// NexoPulse – Supabase Edge Function: metals-orderbook-proxy
// Keeps METALS_API_KEY / EXCHANGE_API_KEY strictly server-side (never exposed in browser).
// Sanitizes upstream payloads before returning normalized { symbol, bids, asks, timestamp }.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const PROXY_BINANCE: Record<string, string> = {
  "XAU/USD": "PAXGUSDT",
  "BTC/USDT": "BTCUSDT",
  "ETH/USDT": "ETHUSDT",
  "SOL/USDT": "SOLUSDT",
};

function sanitizeLevels(raw: unknown): [string, string][] {
  if (!Array.isArray(raw)) return [];
  const out: [string, string][] = [];
  for (const lv of raw) {
    if (!Array.isArray(lv) || lv.length < 2) continue;
    const p = Number(lv[0]);
    const q = Number(lv[1]);
    if (Number.isFinite(p) && Number.isFinite(q) && p > 0 && q > 0) {
      out.push([p.toString(), q.toString()]);
    }
  }
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return new Response("Method Not Allowed", { status: 405, headers: CORS });

  const url = new URL(req.url);
  const symbol = (url.searchParams.get("symbol") ?? "XAU/USD").toUpperCase();
  const metalsApiKey = Deno.env.get("METALS_API_KEY") ?? "";
  const upstreamMetalsUrl = Deno.env.get("METALS_API_BASE_URL") ?? "";

  // Use authenticated upstream metals feed if configured server-side
  if (metalsApiKey && upstreamMetalsUrl) {
    try {
      const r = await fetch(`${upstreamMetalsUrl}?symbol=${encodeURIComponent(symbol)}`, {
        headers: { Authorization: `Bearer ${metalsApiKey}` },
      });
      if (r.ok) {
        const d = await r.json();
        return new Response(JSON.stringify({
          symbol,
          bids: sanitizeLevels(d.bids),
          asks: sanitizeLevels(d.asks),
          timestamp: Date.now(),
          source: "metals-proxy-authenticated",
        }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
    } catch (_) { /* fall through */ }
  }

  // Fallback to public tokenized gold/crypto depth (zero private keys exposed)
  const pair = PROXY_BINANCE[symbol];
  if (!pair) {
    return new Response(JSON.stringify({ error: "No server feed configured for " + symbol }), {
      status: 404,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  const res = await fetch(`https://api.binance.com/api/v3/depth?symbol=${pair}&limit=20`);
  if (!res.ok) {
    return new Response(JSON.stringify({ error: `Upstream HTTP ${res.status}` }), {
      status: 502,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  const raw = await res.json();
  return new Response(JSON.stringify({
    symbol,
    bids: sanitizeLevels(raw.bids),
    asks: sanitizeLevels(raw.asks),
    timestamp: Date.now(),
    source: symbol === "XAU/USD" ? "binance-paxg-proxy" : "binance-proxy",
  }), { headers: { ...CORS, "Content-Type": "application/json" } });
});
