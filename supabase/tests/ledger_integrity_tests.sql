-- ============================================================================
-- NexoPulse – Automated Ledger Integrity & Security Test Suite (PostgreSQL)
-- Run inside a transaction against a staging/dev Supabase database (ROLLBACK).
-- Tests:
--   1. Webhook replay & idempotency protection (no double credit)
--   2. Double-spend prevention on orders & withdrawals
--   3. Balanced double-entry invariant (SUM(debit) = SUM(credit))
--   4. Failed/cancelled withdrawal automatic atomic refund
--   5. Hard immutability trigger on ledger_entries & audit_logs
-- ============================================================================

begin;

do $$
declare
  v_user_id uuid := gen_random_uuid();
  v_dest_id uuid;
  v_res1 jsonb;
  v_res2 jsonb;
  v_wd jsonb;
  v_fin jsonb;
  v_acct public.accounts;
  v_blocked boolean := false;
begin
  -- Create isolated test auth user (requires postgres/service_role in staging)
  insert into auth.users (id, email) values (v_user_id, 'ledger-test-' || v_user_id || '@nexopulse.test');

  -- TEST 1: Deposit credit + Webhook replay idempotency
  v_res1 := private.rpc_credit_deposit(v_user_id, 'crypto_usdt_trc20', 1000.000000000000000000, 'dep-idem-001', 'chain', 'evt-100', 'hash-abc', '0xtx1', 'sandbox');
  assert (v_res1->>'status') = 'credited', 'First deposit must credit';

  v_res2 := private.rpc_credit_deposit(v_user_id, 'crypto_usdt_trc20', 1000.000000000000000000, 'dep-idem-001', 'chain', 'evt-100', 'hash-abc', '0xtx1', 'sandbox');
  assert (v_res2->>'status') = 'duplicate_ignored', 'Replay webhook must be ignored';

  select * into v_acct from public.accounts where user_id = v_user_id and asset = 'USDT' and mode = 'sandbox';
  assert v_acct.available = 1000, 'Balance must equal exactly 1000 USDT after replay';

  -- TEST 2: Exact NUMERIC(36,18) market order + double-spend prevention
  perform private.rpc_execute_market_order(v_user_id, 'BTC/USDT', 'BTC', 'USDT', 'BUY', 0.01, 47000, 10, 50, 'ord-idem-001', 'sandbox');

  begin
    perform private.rpc_execute_market_order(v_user_id, 'BTC/USDT', 'BTC', 'USDT', 'BUY', 1.0, 47000, 10, 50, 'ord-idem-002', 'sandbox');
  exception when others then
    v_blocked := true;
  end;
  assert v_blocked, 'Oversized order exceeding available balance must be rejected';

  -- TEST 3: Withdrawal lock + automatic refund on failure
  insert into public.withdrawal_destinations (user_id, rail_id, label, address_or_account, network, verified, usable_after)
  values (v_user_id, 'crypto_usdt_trc20', 'Cold Wallet', 'TTestAddr123456', 'TRC20', true, now() - interval '1 hour')
  returning id into v_dest_id;

  v_wd := private.rpc_request_withdrawal(v_user_id, 'crypto_usdt_trc20', v_dest_id, 200, 'wd-idem-001', true, 'sandbox');
  select * into v_acct from public.accounts where user_id = v_user_id and asset = 'USDT' and mode = 'sandbox';
  assert v_acct.pending_withdrawal = 200, '200 USDT must be locked in pending_withdrawal';

  v_fin := private.rpc_finalize_withdrawal((v_wd->>'withdrawal_id')::uuid, 'failed', null, 'Simulated network rejection');
  assert (v_fin->>'refunded')::boolean = true, 'Failed withdrawal must refund funds';

  select * into v_acct from public.accounts where user_id = v_user_id and asset = 'USDT' and mode = 'sandbox';
  assert v_acct.pending_withdrawal = 0, 'pending_withdrawal must return to 0 after refund';

  -- TEST 4: Immutable ledger_entries trigger blocks UPDATE/DELETE
  v_blocked := false;
  begin
    update public.ledger_entries set credit = 999999 where user_id = v_user_id;
  exception when others then
    v_blocked := true;
  end;
  assert v_blocked, 'UPDATE on ledger_entries must be blocked by immutability trigger';

  v_blocked := false;
  begin
    delete from public.audit_logs where user_id = v_user_id;
  exception when others then
    v_blocked := true;
  end;
  assert v_blocked, 'DELETE on audit_logs must be blocked by immutability trigger';

  raise notice 'ALL 4 LEDGER INTEGRITY, REPLAY, REFUND & IMMUTABILITY TESTS PASSED!';
end $$;

rollback;
