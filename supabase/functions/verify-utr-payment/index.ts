// NexoPulse – Supabase Edge Function: verify-utr-payment
// 1. User POST (JWT): validates UTR format, enforces server-side plan pricing,
//    prevents duplicate UTR reuse via UNIQUE constraint, saves 'pending' row.
// 2. Admin/Reconciler POST (x-admin-secret): marks UTR 'verified'/'rejected'
//    and atomically unlocks subscription_tier = 'pro' (triggers Realtime push).
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UTR_REGEX = /^[A-Z0-9]{12,22}$/;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) return json({ error: "Server misconfigured" }, 500);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const action = String(payload.action ?? "submit").toLowerCase();

  // Admin / automated bank reconciler verification path
  if (action === "verify" || action === "reject") {
    const adminSecret = Deno.env.get("ADMIN_VERIFY_SECRET") ?? "";
    const provided = req.headers.get("x-admin-secret") ?? "";
    if (!adminSecret || !provided || !timingSafeEqual(provided, adminSecret)) {
      return json({ error: "Unauthorized admin verification request" }, 401);
    }
    const utr = String(payload.utr_number ?? "").trim().replace(/\s+/g, "").toUpperCase();
    if (!UTR_REGEX.test(utr)) {
      return json({ error: "INVALID_UTR_FORMAT", message: "UTR must be 12–22 alphanumeric characters." }, 400);
    }
    const { data, error } = await admin.schema("private").rpc("rpc_verify_utr_and_unlock_pro", {
      p_utr_number: utr,
      p_action: action,
      p_notes: String(payload.notes ?? ""),
    });
    if (error) return json({ error: error.message }, 400);
    return json({ state: action === "verify" ? "verified" : "rejected", verification: data }, 200);
  }

  // Authenticated user UTR submission path
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Authentication required. Please log in first." }, 401);

  const { data: userRes, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userRes.user) return json({ error: "Invalid or expired session" }, 401);

  const planType = String(payload.plan_type ?? "").toLowerCase();
  if (planType !== "annual" && planType !== "monthly") {
    return json({ error: "Invalid plan_type. Choose 'annual' or 'monthly'." }, 400);
  }

  const utr = String(payload.utr_number ?? "").trim().replace(/\s+/g, "").toUpperCase();
  if (!UTR_REGEX.test(utr)) {
    return json(
      {
        error: "INVALID_UTR_FORMAT",
        message: "UTR must be 12–22 alphanumeric characters (standard UPI UTR is 12 digits).",
      },
      400,
    );
  }

  // Zero-trust pricing: ALWAYS compute expected price from server env config
  const annualUsd = Number(Deno.env.get("ANNUAL_PRICE_USD") ?? "19");
  const monthlyUsd = Number(Deno.env.get("MONTHLY_PRICE_USD") ?? "5");
  const fxRateInr = Number(Deno.env.get("USD_TO_INR_RATE") ?? "85");
  const amountUsd = planType === "annual" ? annualUsd : monthlyUsd;
  const currency = String(payload.currency ?? "INR").toUpperCase() === "USD" ? "USD" : "INR";
  const amount = currency === "INR" ? Number((amountUsd * fxRateInr).toFixed(2)) : amountUsd;

  const { data, error } = await admin.schema("private").rpc("rpc_submit_utr_verification", {
    p_user_id: userRes.user.id,
    p_plan_type: planType,
    p_amount: amount,
    p_currency: currency,
    p_amount_usd: amountUsd,
    p_fx_rate_inr: fxRateInr,
    p_utr_number: utr,
  });

  if (error) {
    const isDup = error.message.includes("DUPLICATE_UTR");
    return json(
      {
        error: isDup ? "DUPLICATE_UTR" : error.message,
        message: isDup
          ? "This UTR number has already been submitted. Each transaction reference can only be used once."
          : error.message,
      },
      isDup ? 409 : 400,
    );
  }

  return json(
    {
      state: "pending",
      message: "UTR submitted and pending verification. Pro unlocks automatically via Realtime once confirmed.",
      verification: data,
    },
    201,
  );
});
