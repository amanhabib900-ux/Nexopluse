// NexoPulse – Supabase Edge Function: execute-trade
// Zero-trust trade handler: NEVER trusts client-submitted prices, fees, or totals.
// Fetches authoritative live price server-side, checks max slippage, and calls atomic RPC.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const PAIR_MAP: Record<string, { binance: string; base: string; quote: string }> = {
  "BTC/USDT": { binance: "BTCUSDT", base: "BTC", quote: "USDT" },
  "ETH/USDT": { binance: "ETHUSDT", base: "ETH", quote: "USDT" },
  "SOL/USDT": { binance: "SOLUSDT", base: "SOL", quote: "USDT" },
  "BNB/USDT": { binance: "BNBUSDT", base: "BNB", quote: "USDT" },
  "XRP/USDT": { binance: "XRPUSDT", base: "XRP", quote: "USDT" },
  "DOGE/USDT": { binance: "DOGEUSDT", base: "DOGE", quote: "USDT" },
  "ADA/USDT": { binance: "ADAUSDT", base: "ADA", quote: "USDT" },
  "AVAX/USDT": { binance: "AVAXUSDT", base: "AVAX", quote: "USDT" },
  "XAU/USD": { binance: "PAXGUSDT", base: "XAU", quote: "USDT" },
};

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";

  // Authenticate caller JWT
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const body = await req.json();
  // Hard server-side lock: real-money live trading is disabled on this platform.
  if (body.mode !== "sandbox" && body.mode !== "demo") {
    return new Response(
      JSON.stringify({
        error: "REAL_MONEY_DISABLED",
        code: "REAL_MONEY_DISABLED",
        status: 403,
        message: "Live real-money trading is disabled. Use Demo / Virtual trading mode only.",
      }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
  if (body.confirmed !== true) {
    return new Response(JSON.stringify({ error: "Explicit manual confirmation required" }), { status: 400 });
  }

  const pair = PAIR_MAP[body.symbol];
  if (!pair) return new Response(JSON.stringify({ error: "Unsupported symbol" }), { status: 400 });

  // Authoritative server-side live price lookup (client price is ignored except for slippage guard!)
  const priceRes = await fetch(`https://api.binance.com/api/v3/ticker/bookTicker?symbol=${pair.binance}`);
  if (!priceRes.ok) return new Response(JSON.stringify({ error: "Live price feed unavailable" }), { status: 503 });
  const ticker = await priceRes.json();
  const side = String(body.side || "").toUpperCase();
  const serverPrice = side === "BUY" ? Number(ticker.askPrice) : Number(ticker.bidPrice);
  if (!Number.isFinite(serverPrice) || serverPrice <= 0) {
    return new Response(JSON.stringify({ error: "Invalid market quote" }), { status: 503 });
  }

  const maxSlippageBps = Math.min(500, Math.max(0, Number(body.max_slippage_bps ?? 100)));
  if (body.expected_price) {
    const expected = Number(body.expected_price);
    const driftBps = Math.abs(serverPrice - expected) / expected * 10000;
    if (driftBps > maxSlippageBps) {
      return new Response(JSON.stringify({
        error: `Slippage exceeded (${driftBps.toFixed(1)} bps > ${maxSlippageBps} bps max). Please re-review quote.`,
        server_price: serverPrice,
      }), { status: 409 });
    }
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await admin.schema("private").rpc("rpc_execute_market_order", {
    p_user_id: user.id,
    p_symbol: body.symbol,
    p_base_asset: pair.base,
    p_quote_asset: pair.quote,
    p_side: side,
    p_qty: String(body.qty),
    p_server_price: serverPrice.toFixed(8),
    p_fee_bps: 10, // authoritative 0.10% fee
    p_max_slippage_bps: maxSlippageBps,
    p_idempotency_key: body.idempotency_key,
    p_mode: "sandbox",
  });

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
