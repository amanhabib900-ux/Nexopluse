-- ============================================================================
-- NexoPulse – Pro Subscription & UTR Verification Integrity Tests
-- Runs inside BEGIN ... ROLLBACK so no test data persists.
-- ============================================================================
begin;

do $$
declare
  v_user_a uuid := '00000000-0000-0000-0000-00000000a001';
  v_res jsonb;
  v_tier text;
  v_exp timestamptz;
  v_dup_failed boolean := false;
  v_guard_failed boolean := false;
begin
  -- Seed mock auth user & profile if auth.users is writable in test env
  insert into auth.users (id, email)
  values (v_user_a, 'pro-test-a@example.com')
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name)
  values (v_user_a, 'Pro Test User')
  on conflict (id) do nothing;

  -- 1. Submit valid UTR via server-side RPC
  v_res := private.rpc_submit_utr_verification(
    v_user_a, 'annual', 1615.00, 'INR', 19.00, 85.00, '432198765432'
  );
  assert (v_res->>'status') = 'pending', 'Expected initial status = pending';

  -- 2. Duplicate UTR must be rejected
  begin
    perform private.rpc_submit_utr_verification(
      v_user_a, 'annual', 1615.00, 'INR', 19.00, 85.00, '432198765432'
    );
  exception when others then
    v_dup_failed := true;
  end;
  assert v_dup_failed, 'Duplicate UTR MUST fail UNIQUE constraint';

  -- 3. Verify UTR & confirm Pro unlock in both profiles and subscriptions
  v_res := private.rpc_verify_utr_and_unlock_pro('432198765432', 'verify', 'Bank statement matched');
  assert (v_res->>'subscription_tier') = 'pro', 'Expected subscription_tier = pro';

  select subscription_tier, pro_expires_at into v_tier, v_exp
  from public.profiles where id = v_user_a;
  assert v_tier = 'pro' and v_exp > now() + interval '360 days', 'Profile tier/expiry not updated';

  -- 4. Re-verifying the same UTR is idempotent (must NOT double-extend expiry)
  v_res := private.rpc_verify_utr_and_unlock_pro('432198765432', 'verify', 'Replay check');
  assert (v_res->>'idempotent')::boolean = true, 'Expected idempotent replay result';

  -- 5. Defense-in-depth trigger blocks non-service_role self-upgrade on profiles
  perform set_config('role', 'authenticated', true);
  perform set_config('app.allow_subscription_update', 'off', true);
  begin
    update public.profiles set plan_type = 'monthly' where id = v_user_a;
  exception when others then
    v_guard_failed := true;
  end;
  assert v_guard_failed, 'Non-service_role subscription mutation MUST be blocked';

  raise notice 'ALL PRO SUBSCRIPTION INTEGRITY TESTS PASSED';
end $$;

rollback;
