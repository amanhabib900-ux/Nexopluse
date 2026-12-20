// NexoPulse – Supabase Edge Function: subscription-webhook
// Unified signed webhook handler for Stripe and Razorpay subscriptions.
// Both automated gateways and manual QR+UTR verification converge on the
// same public.profiles.subscription_tier / public.subscriptions rows.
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

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "Server misconfigured" }), { status: 500 });
  }

  const rawBody = await req.text();
  const stripeSigHeader = req.headers.get("stripe-signature");
  const razorpaySigHeader = req.headers.get("x-razorpay-signature");

  let provider: "stripe" | "razorpay" | null = null;
  let userId = "";
  let planType: "annual" | "monthly" = "annual";
  let providerRef = "";
  let amount = 0;
  let currency = "USD";
  let amountUsd = 0;

  if (stripeSigHeader) {
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
    if (!secret) return new Response(JSON.stringify({ error: "Missing STRIPE_WEBHOOK_SECRET" }), { status: 500 });
    const parts = Object.fromEntries(stripeSigHeader.split(",").map((p) => p.split("=")));
    const timestamp = parts.t ?? "";
    const sig = (parts.v1 ?? "").toLowerCase();
    const expected = await hmacSha256Hex(secret, `${timestamp}.${rawBody}`);
    if (!timestamp || !sig || !timingSafeEqual(sig, expected)) {
      return new Response(JSON.stringify({ error: "Invalid Stripe signature" }), { status: 401 });
    }
    const event = JSON.parse(rawBody);
    if (event.type !== "checkout.session.completed" && event.type !== "invoice.paid") {
      return new Response(JSON.stringify({ ignored: event.type }), { status: 200 });
    }
    const obj = event.data?.object ?? {};
    provider = "stripe";
    userId = obj.client_reference_id ?? obj.metadata?.user_id ?? "";
    planType = (obj.metadata?.plan_type === "monthly" ? "monthly" : "annual");
    providerRef = String(obj.id ?? event.id ?? "");
    amount = Number((obj.amount_total ?? obj.amount_paid ?? 0) / 100);
    currency = String(obj.currency ?? "usd").toUpperCase();
    amountUsd = currency === "INR" ? Number((amount / Number(Deno.env.get("USD_TO_INR_RATE") ?? "85")).toFixed(2)) : amount;
  } else if (razorpaySigHeader) {
    const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") ?? "";
    if (!secret) return new Response(JSON.stringify({ error: "Missing RAZORPAY_WEBHOOK_SECRET" }), { status: 500 });
    const expected = await hmacSha256Hex(secret, rawBody);
    if (!timingSafeEqual(razorpaySigHeader.trim().toLowerCase(), expected)) {
      return new Response(JSON.stringify({ error: "Invalid Razorpay signature" }), { status: 401 });
    }
    const event = JSON.parse(rawBody);
    if (event.event !== "payment.captured" && event.event !== "subscription.activated") {
      return new Response(JSON.stringify({ ignored: event.event }), { status: 200 });
    }
    const entity = event.payload?.payment?.entity ?? event.payload?.subscription?.entity ?? {};
    provider = "razorpay";
    userId = entity.notes?.user_id ?? "";
    planType = (entity.notes?.plan_type === "monthly" ? "monthly" : "annual");
    providerRef = String(entity.id ?? "");
    amount = Number((entity.amount ?? 0) / 100);
    currency = String(entity.currency ?? "INR").toUpperCase();
    amountUsd = currency === "INR" ? Number((amount / Number(Deno.env.get("USD_TO_INR_RATE") ?? "85")).toFixed(2)) : amount;
  } else {
    return new Response(JSON.stringify({ error: "Missing supported webhook signature header" }), { status: 400 });
  }

  if (!userId || !providerRef || amount <= 0) {
    return new Response(JSON.stringify({ error: "Missing required metadata (user_id, ref, amount)" }), { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await admin.schema("private").rpc("rpc_activate_gateway_subscription", {
    p_user_id: userId,
    p_plan_type: planType,
    p_provider: provider,
    p_provider_ref: providerRef,
    p_amount: amount,
    p_currency: currency,
    p_amount_usd: amountUsd,
    p_pro_expires_at: null,
  });

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
  return new Response(JSON.stringify({ ok: true, subscription: data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
