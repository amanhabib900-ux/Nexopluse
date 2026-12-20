// NexoPulse – Supabase Edge Function: deposit-webhook
// Verifies HMAC-SHA256 signature cryptographically (constant-time compare) before
// crediting the immutable double-entry ledger via service_role RPC.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(body: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const webhookSecret = Deno.env.get("PAYMENT_WEBHOOK_SECRET") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!webhookSecret || !supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "Server misconfigured" }), { status: 500 });
  }

  const rawBody = await req.text();
  const providedSig = (req.headers.get("x-webhook-signature") ?? "").replace(/^sha256=/i, "").trim().toLowerCase();
  const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);

  if (!providedSig || !timingSafeEqual(providedSig, expectedSig)) {
    return new Response(JSON.stringify({ error: "Invalid webhook signature" }), { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  // Hard server-side lock: real-money deposits are disabled on this platform.
  if (payload.mode !== "sandbox" && payload.mode !== "demo") {
    return new Response(
      JSON.stringify({
        error: "REAL_MONEY_DISABLED",
        code: "REAL_MONEY_DISABLED",
        status: 403,
        message: "Real-money deposits are disabled. Add custom virtual demo funds in the Demo Wallet.",
      }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
  const payloadHash = await sha256Hex(rawBody);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data, error } = await admin.schema("private").rpc("rpc_credit_deposit", {
    p_user_id: payload.user_id,
    p_rail_id: payload.rail_id,
    p_amount: String(payload.amount), // string preserves full NUMERIC(36,18) precision
    p_idempotency_key: payload.idempotency_key,
    p_provider: payload.provider ?? "gateway",
    p_event_id: payload.event_id,
    p_payload_hash: payloadHash,
    p_tx_hash: payload.tx_hash ?? null,
    p_mode: payload.mode === "sandbox" ? "sandbox" : "live",
  });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400 });
  }
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
