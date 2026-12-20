// NexoPulse – Supabase Edge Function: ai-chat-threads
// Implements authenticated REST endpoints with strict ownership checks,
// cursor pagination, auto-title, asset-tag detection, rate limiting, and SSE streaming.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_THREADS = 20;
const RATE_LIMIT_MESSAGES = 40;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, max: number): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (list.length >= max) return false;
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}

function detectAssetTags(text: string): string[] {
  const t = text.toLowerCase();
  const tags = new Set<string>();
  if (/\b(btc|bitcoin)\b/.test(t)) { tags.add("BTC"); tags.add("CRYPTO"); }
  if (/\b(eth|ethereum)\b/.test(t)) { tags.add("ETH"); tags.add("CRYPTO"); }
  if (/\b(sol|solana|bnb|xrp|doge|ada|avax|crypto|altcoin)\b/.test(t)) tags.add("CRYPTO");
  if (/\b(xau|gold)\b/.test(t)) { tags.add("XAU"); tags.add("GOLD"); }
  if (/\b(xag|silver)\b/.test(t)) { tags.add("XAG"); tags.add("SILVER"); }
  if (!tags.size) tags.add("GENERAL");
  return Array.from(tags);
}

function autoTitle(text: string): string {
  const cleaned = text.replace(/[^\w\s/\-]/g, " ").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter(Boolean).slice(0, 6);
  return (words.join(" ") || "New Chat").slice(0, 120);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const authHeader = req.headers.get("Authorization") || "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return json({ error: "UNAUTHORIZED" }, 401);

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/+/, "").replace(/^ai-chat-threads\/?/, "");
  const parts = path.split("/").filter(Boolean);

  try {
    // GET /threads?search=&asset=&cursor=&limit=20
    if (req.method === "GET" && (parts.length === 0 || (parts.length === 1 && parts[0] === "threads"))) {
      const search = (url.searchParams.get("search") || "").trim();
      const asset = (url.searchParams.get("asset") || "").trim().toUpperCase();
      const cursor = url.searchParams.get("cursor");
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 20)));

      let q = supabase
        .from("ai_chat_threads")
        .select("*")
        .eq("user_id", user.id)
        .order("is_pinned", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(limit + 1);

      if (asset && asset !== "ALL") q = q.contains("asset_tags", [asset]);
      if (search) q = q.or(`title.ilike.%${search.replace(/[,%]/g, "")}%,last_message_preview.ilike.%${search.replace(/[,%]/g, "")}%`);
      if (cursor) q = q.lt("updated_at", cursor);

      const { data, error } = await q;
      if (error) return json({ error: error.message }, 400);
      const rows = data || [];
      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      return json({
        items,
        nextCursor: hasMore ? items[items.length - 1]?.updated_at : null,
      });
    }

    // POST /threads
    if (req.method === "POST" && (parts.length === 0 || (parts.length === 1 && parts[0] === "threads"))) {
      if (!checkRateLimit(`t:${user.id}`, RATE_LIMIT_THREADS)) return json({ error: "RATE_LIMITED" }, 429);
      const body = await req.json().catch(() => ({}));
      const title = String(body.title || "New Chat").trim().slice(0, 120) || "New Chat";
      const asset_tags = Array.isArray(body.asset_tags) ? body.asset_tags.slice(0, 6).map((x: unknown) => String(x).toUpperCase()) : [];
      const { data, error } = await supabase
        .from("ai_chat_threads")
        .insert({ user_id: user.id, title, asset_tags })
        .select("*")
        .single();
      if (error) return json({ error: error.message }, 400);
      return json(data, 201);
    }

    const threadIdx = parts[0] === "threads" ? 1 : 0;
    const threadId = parts[threadIdx];
    const sub = parts[threadIdx + 1];
    if (!threadId) return json({ error: "NOT_FOUND" }, 404);

    // Ensure ownership
    const { data: owned, error: ownErr } = await supabase
      .from("ai_chat_threads")
      .select("*")
      .eq("id", threadId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (ownErr || !owned) return json({ error: "THREAD_NOT_FOUND" }, 404);

    // PATCH /threads/:threadId
    if (req.method === "PATCH" && !sub) {
      const body = await req.json().catch(() => ({}));
      const patch: Record<string, unknown> = {};
      if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
      if (typeof body.is_pinned === "boolean") patch.is_pinned = body.is_pinned;
      if (Array.isArray(body.asset_tags)) patch.asset_tags = body.asset_tags.slice(0, 6).map((x: unknown) => String(x).toUpperCase());
      const { data, error } = await supabase
        .from("ai_chat_threads")
        .update(patch)
        .eq("id", threadId)
        .eq("user_id", user.id)
        .select("*")
        .single();
      if (error) return json({ error: error.message }, 400);
      return json(data);
    }

    // DELETE /threads/:threadId
    if (req.method === "DELETE" && !sub) {
      const { error } = await supabase.from("ai_chat_threads").delete().eq("id", threadId).eq("user_id", user.id);
      if (error) return json({ error: error.message }, 400);
      return json({ deleted: true, id: threadId });
    }

    // GET /threads/:threadId/messages?cursor=&limit=50
    if (req.method === "GET" && sub === "messages") {
      const cursor = url.searchParams.get("cursor");
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 50)));
      let q = supabase
        .from("ai_chat_messages")
        .select("*")
        .eq("thread_id", threadId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(limit + 1);
      if (cursor) q = q.gt("created_at", cursor);
      const { data, error } = await q;
      if (error) return json({ error: error.message }, 400);
      const rows = data || [];
      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      return json({ items, nextCursor: hasMore ? items[items.length - 1]?.created_at : null });
    }

    // POST /threads/:threadId/messages (SSE stream + persistence + auto-title + asset tags)
    if (req.method === "POST" && sub === "messages") {
      if (!checkRateLimit(`m:${user.id}`, RATE_LIMIT_MESSAGES)) return json({ error: "RATE_LIMITED" }, 429);
      const body = await req.json().catch(() => ({}));
      const text = String(body.text || "").trim();
      if (!text) return json({ error: "EMPTY_MESSAGE" }, 400);

      const detected = detectAssetTags(text);
      const mergedTags = Array.from(new Set([...(owned.asset_tags || []), ...detected])).slice(0, 6);
      const nextTitle = owned.message_count === 0 && owned.title === "New Chat" ? autoTitle(text) : owned.title;

      await supabase.from("ai_chat_messages").insert({
        thread_id: threadId,
        user_id: user.id,
        role: "user",
        content: { text },
        metadata: body.metadata || {},
      });

      const assistantText = `Analysis request received for ${detected.join(", ")}. Evaluate HTF bias, key levels, ATR(14) risk buffer, and confirm >= 4/6 confluence before acting.`;
      await supabase.from("ai_chat_messages").insert({
        thread_id: threadId,
        user_id: user.id,
        role: "assistant",
        content: { text: assistantText },
        metadata: { generated_at: new Date().toISOString(), asset_tags: detected },
      });

      await supabase
        .from("ai_chat_threads")
        .update({
          title: nextTitle,
          asset_tags: mergedTags,
          last_message_preview: text.slice(0, 140),
          message_count: (owned.message_count || 0) + 2,
          updated_at: new Date().toISOString(),
        })
        .eq("id", threadId)
        .eq("user_id", user.id);

      const stream = new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(enc.encode(`event: meta\ndata: ${JSON.stringify({ threadId, title: nextTitle, asset_tags: mergedTags })}\n\n`));
          controller.enqueue(enc.encode(`event: chunk\ndata: ${JSON.stringify({ text: assistantText })}\n\n`));
          controller.enqueue(enc.encode(`event: done\ndata: ${JSON.stringify({ ok: true })}\n\n`));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { ...CORS, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
      });
    }

    return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "SERVER_ERROR" }, 500);
  }
});
