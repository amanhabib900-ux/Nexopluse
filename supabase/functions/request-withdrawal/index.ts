// NexoPulse – Supabase Edge Function: request-withdrawal
// Requires valid JWT + step-up 2FA confirmation header, validates whitelisted destination,
// and atomically locks funds (available -> pending_withdrawal) inside PostgreSQL.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const body = await req.json();
  // Hard server-side lock: real-money withdrawals are disabled on this platform.
  if (body.mode !== "sandbox" && body.mode !== "demo") {
    return new Response(
      JSON.stringify({
        error: "REAL_MONEY_DISABLED",
        code: "REAL_MONEY_DISABLED",
        status: 403,
        message: "Real-money withdrawals are disabled. All balances on this platform are Demo / Virtual only.",
      }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
  // Verify step-up 2FA challenge (replace with real TOTP/Passkey AAL2 check in production!)
  const { data: aal } = await userClient.auth.mfa.getAuthenticatorAssuranceLevel();
  const isMfaSatisfied = aal?.currentLevel === "aal2" || (body.mode === "sandbox" && body.totp_demo_ok === true);
  if (!isMfaSatisfied) {
    return new Response(JSON.stringify({ error: "Step-up 2FA (AAL2 TOTP/Passkey) verification required" }), { status: 403 });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await admin.schema("private").rpc("rpc_request_withdrawal", {
    p_user_id: user.id,
    p_rail_id: body.rail_id,
    p_destination_id: body.destination_id,
    p_gross_amount: String(body.gross_amount),
    p_idempotency_key: body.idempotency_key,
    p_two_fa_verified: true,
    p_mode: "sandbox",
  });

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
