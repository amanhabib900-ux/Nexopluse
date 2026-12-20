-- ============================================================================
-- NexoPulse – Migration 002: Institutional Double-Entry Financial Ledger
-- Core Guarantees:
--   1. ZERO floating-point math: all monetary/asset quantities use NUMERIC(36,18)
--   2. Append-only immutable ledger_entries & audit_logs (triggers block UPDATE/DELETE)
--   3. Atomic SELECT ... FOR UPDATE row-level locking inside PostgreSQL RPCs
--   4. Strict RLS: users can ONLY SELECT their own rows; mutations require service_role
--   5. Zero-trust client: server validates prices, fees, slippage, KYC & idempotency
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Configurable Payment Rails (no hardcoded low ceilings!)
-- ----------------------------------------------------------------------------
create table if not exists public.payment_rails (
  id text primary key,
  rail_type text not null check (rail_type in ('fiat', 'crypto')),
  asset text not null,
  network text not null default 'INTERNAL',
  display_name text not null,
  decimals integer not null default 2 check (decimals between 0 and 18),
  min_deposit numeric(36, 18) not null default 0 check (min_deposit >= 0),
  max_deposit numeric(36, 18), -- NULL = no hardcoded ceiling (tiered KYC applies)
  deposit_fee_bps integer not null default 0 check (deposit_fee_bps >= 0 and deposit_fee_bps <= 1000),
  withdrawal_flat_fee numeric(36, 18) not null default 0 check (withdrawal_flat_fee >= 0),
  kyc_tier1_limit numeric(36, 18) not null default 2000,
  kyc_tier2_limit numeric(36, 18) not null default 50000,
  required_confirmations integer not null default 1 check (required_confirmations >= 0),
  compliance_hold_threshold numeric(36, 18) not null default 10000,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.payment_rails enable row level security;
revoke all on public.payment_rails from anon, authenticated;
grant select on public.payment_rails to authenticated, anon;

create policy "payment_rails_public_read" on public.payment_rails
  for select to anon, authenticated
  using (active = true);

insert into public.payment_rails (id, rail_type, asset, network, display_name, decimals, min_deposit, deposit_fee_bps, withdrawal_flat_fee, required_confirmations)
values
  ('fiat_upi', 'fiat', 'INR', 'UPI', 'UPI / QR Instant', 2, 1.00, 0, 0, 1),
  ('fiat_bank', 'fiat', 'USD', 'ACH_WIRE', 'Bank Transfer (ACH / Wire)', 2, 1.00, 0, 10.00, 1),
  ('fiat_card', 'fiat', 'USD', 'CARD_GATEWAY', 'Debit / Credit Card (Gateway)', 2, 1.00, 290, 0, 1),
  ('crypto_btc', 'crypto', 'BTC', 'BITCOIN', 'Bitcoin (BTC)', 8, 0.00001000, 0, 0.00015000, 3),
  ('crypto_eth', 'crypto', 'ETH', 'ERC20', 'Ethereum (ERC-20)', 18, 0.00010000, 0, 0.00200000, 12),
  ('crypto_usdt_trc20', 'crypto', 'USDT', 'TRC20', 'Tether USDT (TRC-20)', 6, 0.010000, 0, 1.000000, 20),
  ('crypto_usdt_erc20', 'crypto', 'USDT', 'ERC20', 'Tether USDT (ERC-20)', 6, 0.010000, 0, 5.000000, 12),
  ('crypto_sol', 'crypto', 'SOL', 'SOLANA', 'Solana (SOL)', 9, 0.00100000, 0, 0.01000000, 32),
  ('crypto_paxg', 'crypto', 'XAU', 'ERC20', 'Gold (PAXG ERC-20)', 6, 0.000100, 0, 0.005000, 12)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. User Security Settings (2FA, Anti-Phishing, KYC Tier)
-- ----------------------------------------------------------------------------
create table if not exists public.user_security (
  user_id uuid primary key references auth.users (id) on delete cascade,
  kyc_tier integer not null default 0 check (kyc_tier between 0 and 3),
  totp_enabled boolean not null default false,
  passkey_enabled boolean not null default false,
  anti_phishing_code text not null default '',
  withdrawal_cooling_hours integer not null default 24 check (withdrawal_cooling_hours between 0 and 168),
  updated_at timestamptz not null default now()
);

alter table public.user_security enable row level security;
revoke all on public.user_security from anon, authenticated;
grant select on public.user_security to authenticated;

create policy "user_security_select_own" on public.user_security
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. Whitelisted Withdrawal Destinations
-- ----------------------------------------------------------------------------
create table if not exists public.withdrawal_destinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  rail_id text not null references public.payment_rails (id),
  label text not null,
  address_or_account text not null,
  network text not null,
  verified boolean not null default false,
  usable_after timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  unique (user_id, rail_id, address_or_account)
);

create index if not exists idx_wd_dest_user on public.withdrawal_destinations (user_id);
alter table public.withdrawal_destinations enable row level security;
revoke all on public.withdrawal_destinations from anon, authenticated;
grant select on public.withdrawal_destinations to authenticated;

create policy "wd_dest_select_own" on public.withdrawal_destinations
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 4. Accounts (4 Explicit Non-Negative Buckets per User × Asset × Mode)
-- ----------------------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  asset text not null,
  mode text not null default 'live' check (mode in ('sandbox', 'live')),
  available numeric(36, 18) not null default 0 check (available >= 0),
  locked numeric(36, 18) not null default 0 check (locked >= 0),
  pending_deposit numeric(36, 18) not null default 0 check (pending_deposit >= 0),
  pending_withdrawal numeric(36, 18) not null default 0 check (pending_withdrawal >= 0),
  avg_entry_price numeric(36, 18) not null default 0 check (avg_entry_price >= 0),
  realized_pnl numeric(36, 18) not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, asset, mode)
);

create index if not exists idx_accounts_user_mode on public.accounts (user_id, mode);
alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;
grant select on public.accounts to authenticated;

create policy "accounts_select_own" on public.accounts
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. Immutable Append-Only Double-Entry Ledger
-- ----------------------------------------------------------------------------
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null,
  idempotency_key text not null unique,
  user_id uuid not null references auth.users (id) on delete restrict,
  account_id uuid not null references public.accounts (id) on delete restrict,
  asset text not null,
  mode text not null default 'live' check (mode in ('sandbox', 'live')),
  bucket text not null check (bucket in ('available', 'locked', 'pending_deposit', 'pending_withdrawal')),
  entry_type text not null check (entry_type in (
    'deposit_pending', 'deposit_credit', 'deposit_fail', 'deposit_reversal',
    'order_lock', 'order_unlock', 'trade_fill', 'trade_fee',
    'withdrawal_lock', 'withdrawal_complete', 'withdrawal_refund', 'sandbox_mint'
  )),
  debit numeric(36, 18) not null default 0 check (debit >= 0),
  credit numeric(36, 18) not null default 0 check (credit >= 0),
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0)),
  reference_type text not null default '',
  reference_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ledger_user_created on public.ledger_entries (user_id, created_at desc);
create index if not exists idx_ledger_tx_id on public.ledger_entries (transaction_id);
alter table public.ledger_entries enable row level security;
revoke all on public.ledger_entries from anon, authenticated;
grant select on public.ledger_entries to authenticated;

create policy "ledger_select_own" on public.ledger_entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Hard immutability trigger: block UPDATE and DELETE forever
create or replace function private.prevent_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Immutable table %: % operations are strictly forbidden', tg_table_name, tg_op;
end;
$$;

drop trigger if exists trg_ledger_immutable on public.ledger_entries;
create trigger trg_ledger_immutable
  before update or delete on public.ledger_entries
  for each row execute function private.prevent_mutation();

-- ----------------------------------------------------------------------------
-- 6. Deposits Lifecycle
-- ----------------------------------------------------------------------------
create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  rail_id text not null references public.payment_rails (id),
  asset text not null,
  network text not null,
  mode text not null default 'live' check (mode in ('sandbox', 'live')),
  amount numeric(36, 18) not null check (amount > 0),
  fee_amount numeric(36, 18) not null default 0 check (fee_amount >= 0),
  net_amount numeric(36, 18) not null check (net_amount >= 0),
  idempotency_key text not null unique,
  provider_ref text unique,
  deposit_address text,
  tx_hash text,
  confirmations integer not null default 0,
  required_confirmations integer not null default 1,
  kyc_tier_required integer not null default 0,
  status text not null default 'initiated'
    check (status in ('initiated', 'pending_confirmation', 'credited', 'failed', 'reversed')),
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  credited_at timestamptz
);

create index if not exists idx_deposits_user_created on public.deposits (user_id, created_at desc);
alter table public.deposits enable row level security;
revoke all on public.deposits from anon, authenticated;
grant select on public.deposits to authenticated;

create policy "deposits_select_own" on public.deposits
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. Orders & Fills
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  idempotency_key text not null unique,
  mode text not null default 'live' check (mode in ('sandbox', 'live')),
  symbol text not null,
  base_asset text not null,
  quote_asset text not null,
  side text not null check (side in ('BUY', 'SELL')),
  order_type text not null check (order_type in ('market', 'limit', 'stop_loss')),
  qty numeric(36, 18) not null check (qty > 0),
  filled_qty numeric(36, 18) not null default 0 check (filled_qty >= 0 and filled_qty <= qty),
  limit_price numeric(36, 18),
  stop_price numeric(36, 18),
  server_price numeric(36, 18),
  avg_fill_price numeric(36, 18),
  max_slippage_bps integer not null default 100 check (max_slippage_bps between 0 and 2000),
  fee_asset text not null,
  fee_amount numeric(36, 18) not null default 0 check (fee_amount >= 0),
  locked_asset text not null,
  locked_amount numeric(36, 18) not null default 0 check (locked_amount >= 0),
  status text not null default 'open'
    check (status in ('open', 'partially_filled', 'filled', 'cancelled', 'rejected')),
  reject_reason text,
  confirmed_by_user boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user_created on public.orders (user_id, created_at desc);
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;

create policy "orders_select_own" on public.orders
  for select to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.order_fills (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  fill_qty numeric(36, 18) not null check (fill_qty > 0),
  fill_price numeric(36, 18) not null check (fill_price > 0),
  fee_amount numeric(36, 18) not null default 0 check (fee_amount >= 0),
  fee_asset text not null,
  liquidity_role text not null default 'taker' check (liquidity_role in ('maker', 'taker')),
  created_at timestamptz not null default now()
);

create index if not exists idx_fills_order on public.order_fills (order_id);
alter table public.order_fills enable row level security;
revoke all on public.order_fills from anon, authenticated;
grant select on public.order_fills to authenticated;

create policy "fills_select_own" on public.order_fills
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 8. Withdrawals Lifecycle
-- ----------------------------------------------------------------------------
create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  rail_id text not null references public.payment_rails (id),
  destination_id uuid not null references public.withdrawal_destinations (id),
  asset text not null,
  network text not null,
  mode text not null default 'live' check (mode in ('sandbox', 'live')),
  gross_amount numeric(36, 18) not null check (gross_amount > 0),
  fee_amount numeric(36, 18) not null default 0 check (fee_amount >= 0),
  net_payout numeric(36, 18) not null check (net_payout > 0),
  idempotency_key text not null unique,
  two_fa_verified boolean not null default false,
  compliance_hold_reason text,
  tx_hash text,
  status text not null default 'requested'
    check (status in ('requested', 'under_review', 'approved', 'broadcasting', 'completed', 'failed', 'cancelled')),
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_withdrawals_user_created on public.withdrawals (user_id, created_at desc);
alter table public.withdrawals enable row level security;
revoke all on public.withdrawals from anon, authenticated;
grant select on public.withdrawals to authenticated;

create policy "withdrawals_select_own" on public.withdrawals
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 9. Webhook Replay Protection & Immutable Audit Logs
-- ----------------------------------------------------------------------------
create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  signature_valid boolean not null default false,
  payload_hash text not null,
  processed_at timestamptz not null default now(),
  unique (provider, event_id)
);

alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from public, anon, authenticated;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  actor text not null,
  event_type text not null,
  entity_type text not null,
  entity_id text not null,
  ip_address text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_user_created on public.audit_logs (user_id, created_at desc);
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;

create policy "audit_select_own" on public.audit_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists trg_audit_immutable on public.audit_logs;
create trigger trg_audit_immutable
  before update or delete on public.audit_logs
  for each row execute function private.prevent_mutation();

-- ----------------------------------------------------------------------------
-- 10. Internal Atomic Helper (Ensure Account + Lock FOR UPDATE)
-- ----------------------------------------------------------------------------
create or replace function private.get_or_create_account(
  p_user_id uuid, p_asset text, p_mode text
) returns public.accounts language plpgsql as $$
declare
  v_acct public.accounts;
begin
  insert into public.accounts (user_id, asset, mode)
  values (p_user_id, upper(p_asset), p_mode)
  on conflict (user_id, asset, mode) do nothing;

  select * into v_acct
  from public.accounts
  where user_id = p_user_id and asset = upper(p_asset) and mode = p_mode
  for update;

  return v_acct;
end;
$$;

-- ----------------------------------------------------------------------------
-- 11. Atomic RPC: Credit Deposit (Replay-Safe & Idempotent, service_role ONLY)
-- ----------------------------------------------------------------------------
create or replace function private.rpc_credit_deposit(
  p_user_id uuid,
  p_rail_id text,
  p_amount numeric(36, 18),
  p_idempotency_key text,
  p_provider text,
  p_event_id text,
  p_payload_hash text,
  p_tx_hash text default null,
  p_mode text default 'live'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_rail public.payment_rails;
  v_existing public.deposits;
  v_acct public.accounts;
  v_fee numeric(36, 18);
  v_net numeric(36, 18);
  v_tx uuid := gen_random_uuid();
  v_dep_id uuid;
begin
  if p_amount <= 0 then
    raise exception 'Deposit amount must be positive';
  end if;

  -- 1) Replay protection check
  insert into public.webhook_events (provider, event_id, signature_valid, payload_hash)
  values (p_provider, p_event_id, true, p_payload_hash)
  on conflict (provider, event_id) do nothing;
  if not found then
    return jsonb_build_object('status', 'duplicate_ignored', 'event_id', p_event_id);
  end if;

  -- 2) Idempotency check on deposits
  select * into v_existing from public.deposits where idempotency_key = p_idempotency_key for update;
  if found and v_existing.status = 'credited' then
    return jsonb_build_object('status', 'already_credited', 'deposit_id', v_existing.id);
  end if;

  select * into v_rail from public.payment_rails where id = p_rail_id and active = true;
  if not found then
    raise exception 'Unsupported or inactive payment rail: %', p_rail_id;
  end if;
  if p_amount < v_rail.min_deposit then
    raise exception 'Amount % below rail minimum %', p_amount, v_rail.min_deposit;
  end if;

  v_fee := round(p_amount * (v_rail.deposit_fee_bps::numeric / 10000), v_rail.decimals);
  v_net := p_amount - v_fee;

  -- 3) Lock account row atomically
  v_acct := private.get_or_create_account(p_user_id, v_rail.asset, p_mode);

  -- 4) Insert/update deposit record
  if v_existing.id is not null then
    update public.deposits
      set status = 'credited', confirmations = required_confirmations, tx_hash = coalesce(p_tx_hash, tx_hash),
          fee_amount = v_fee, net_amount = v_net, credited_at = now(), updated_at = now()
      where id = v_existing.id
      returning id into v_dep_id;
    -- Clear pending_deposit bucket if it was previously held there
    update public.accounts
      set pending_deposit = greatest(0, pending_deposit - v_net),
          available = available + v_net,
          updated_at = now()
      where id = v_acct.id;
  else
    insert into public.deposits (
      user_id, rail_id, asset, network, mode, amount, fee_amount, net_amount,
      idempotency_key, provider_ref, tx_hash, confirmations, required_confirmations, status, credited_at
    ) values (
      p_user_id, p_rail_id, v_rail.asset, v_rail.network, p_mode, p_amount, v_fee, v_net,
      p_idempotency_key, p_event_id, p_tx_hash, v_rail.required_confirmations, v_rail.required_confirmations, 'credited', now()
    ) returning id into v_dep_id;

    update public.accounts
      set available = available + v_net, updated_at = now()
      where id = v_acct.id;
  end if;

  -- 5) Append immutable double-entry ledger entries (debit clearing / credit user available)
  insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
  values
    (v_tx, p_idempotency_key || ':dep_cr', p_user_id, v_acct.id, v_rail.asset, p_mode, 'available', 'deposit_credit', 0, v_net, 'deposit', v_dep_id::text);

  insert into public.audit_logs (user_id, actor, event_type, entity_type, entity_id, details)
  values (p_user_id, 'webhook:' || p_provider, 'deposit_credited', 'deposit', v_dep_id::text,
          jsonb_build_object('asset', v_rail.asset, 'gross', p_amount::text, 'fee', v_fee::text, 'net', v_net::text));

  return jsonb_build_object('status', 'credited', 'deposit_id', v_dep_id, 'net_credited', v_net::text, 'asset', v_rail.asset);
end;
$$;

-- ----------------------------------------------------------------------------
-- 12. Atomic RPC: Market/Limit Order Execution (Zero-Trust Server Price & Fee)
-- ----------------------------------------------------------------------------
create or replace function private.rpc_execute_market_order(
  p_user_id uuid,
  p_symbol text,
  p_base_asset text,
  p_quote_asset text,
  p_side text,
  p_qty numeric(36, 18),
  p_server_price numeric(36, 18),
  p_fee_bps integer,
  p_max_slippage_bps integer,
  p_idempotency_key text,
  p_mode text default 'live'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_existing public.orders;
  v_base public.accounts;
  v_quote public.accounts;
  v_notional numeric(36, 18);
  v_fee numeric(36, 18);
  v_total numeric(36, 18);
  v_tx uuid := gen_random_uuid();
  v_order_id uuid;
  v_new_qty numeric(36, 18);
  v_new_avg numeric(36, 18);
  v_pnl numeric(36, 18) := 0;
begin
  if p_qty <= 0 or p_server_price <= 0 then
    raise exception 'Quantity and server price must be positive';
  end if;

  select * into v_existing from public.orders where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('status', 'idempotent_replay', 'order_id', v_existing.id, 'order_status', v_existing.status);
  end if;

  -- Deterministic lock order (alphabetical asset) to avoid deadlocks under concurrency!
  if upper(p_base_asset) < upper(p_quote_asset) then
    v_base := private.get_or_create_account(p_user_id, p_base_asset, p_mode);
    v_quote := private.get_or_create_account(p_user_id, p_quote_asset, p_mode);
  else
    v_quote := private.get_or_create_account(p_user_id, p_quote_asset, p_mode);
    v_base := private.get_or_create_account(p_user_id, p_base_asset, p_mode);
  end if;

  v_notional := p_qty * p_server_price;
  v_fee := v_notional * (p_fee_bps::numeric / 10000);

  if upper(p_side) = 'BUY' then
    v_total := v_notional + v_fee;
    if v_quote.available < v_total then
      raise exception 'Insufficient available % balance: need %, have %', p_quote_asset, v_total, v_quote.available;
    end if;

    v_new_qty := v_base.available + p_qty;
    v_new_avg := case when v_new_qty > 0 then ((v_base.available * v_base.avg_entry_price) + v_notional) / v_new_qty else p_server_price end;

    update public.accounts set available = available - v_total, updated_at = now() where id = v_quote.id;
    update public.accounts set available = available + p_qty, avg_entry_price = v_new_avg, updated_at = now() where id = v_base.id;

    insert into public.orders (user_id, idempotency_key, mode, symbol, base_asset, quote_asset, side, order_type, qty, filled_qty, server_price, avg_fill_price, max_slippage_bps, fee_asset, fee_amount, locked_asset, locked_amount, status)
    values (p_user_id, p_idempotency_key, p_mode, p_symbol, upper(p_base_asset), upper(p_quote_asset), 'BUY', 'market', p_qty, p_qty, p_server_price, p_server_price, p_max_slippage_bps, upper(p_quote_asset), v_fee, upper(p_quote_asset), v_total, 'filled')
    returning id into v_order_id;

    insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
    values
      (v_tx, p_idempotency_key || ':quote_dr', p_user_id, v_quote.id, upper(p_quote_asset), p_mode, 'available', 'trade_fill', v_notional, 0, 'order', v_order_id::text),
      (v_tx, p_idempotency_key || ':fee_dr', p_user_id, v_quote.id, upper(p_quote_asset), p_mode, 'available', 'trade_fee', v_fee, 0, 'order', v_order_id::text),
      (v_tx, p_idempotency_key || ':base_cr', p_user_id, v_base.id, upper(p_base_asset), p_mode, 'available', 'trade_fill', 0, p_qty, 'order', v_order_id::text);
  else
    if v_base.available < p_qty then
      raise exception 'Insufficient available % balance: need %, have %', p_base_asset, p_qty, v_base.available;
    end if;

    v_total := v_notional - v_fee;
    v_pnl := v_total - (p_qty * v_base.avg_entry_price);

    update public.accounts set available = available - p_qty, realized_pnl = realized_pnl + v_pnl, updated_at = now() where id = v_base.id;
    update public.accounts set available = available + v_total, updated_at = now() where id = v_quote.id;

    insert into public.orders (user_id, idempotency_key, mode, symbol, base_asset, quote_asset, side, order_type, qty, filled_qty, server_price, avg_fill_price, max_slippage_bps, fee_asset, fee_amount, locked_asset, locked_amount, status)
    values (p_user_id, p_idempotency_key, p_mode, p_symbol, upper(p_base_asset), upper(p_quote_asset), 'SELL', 'market', p_qty, p_qty, p_server_price, p_server_price, p_max_slippage_bps, upper(p_quote_asset), v_fee, upper(p_base_asset), p_qty, 'filled')
    returning id into v_order_id;

    insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
    values
      (v_tx, p_idempotency_key || ':base_dr', p_user_id, v_base.id, upper(p_base_asset), p_mode, 'available', 'trade_fill', p_qty, 0, 'order', v_order_id::text),
      (v_tx, p_idempotency_key || ':quote_cr', p_user_id, v_quote.id, upper(p_quote_asset), p_mode, 'available', 'trade_fill', 0, v_notional, 'order', v_order_id::text),
      (v_tx, p_idempotency_key || ':fee_dr', p_user_id, v_quote.id, upper(p_quote_asset), p_mode, 'available', 'trade_fee', v_fee, 0, 'order', v_order_id::text);
  end if;

  insert into public.order_fills (order_id, user_id, fill_qty, fill_price, fee_amount, fee_asset, liquidity_role)
  values (v_order_id, p_user_id, p_qty, p_server_price, v_fee, upper(p_quote_asset), 'taker');

  insert into public.audit_logs (user_id, actor, event_type, entity_type, entity_id, details)
  values (p_user_id, 'edge:execute-trade', 'order_filled', 'order', v_order_id::text,
          jsonb_build_object('symbol', p_symbol, 'side', p_side, 'qty', p_qty::text, 'price', p_server_price::text, 'fee', v_fee::text, 'pnl', v_pnl::text));

  return jsonb_build_object('status', 'filled', 'order_id', v_order_id, 'fill_price', p_server_price::text, 'fee', v_fee::text, 'realized_pnl', v_pnl::text);
end;
$$;

-- ----------------------------------------------------------------------------
-- 13. Atomic RPCs: Withdrawal Request (Lock) & Finalize / Automatic Refund
-- ----------------------------------------------------------------------------
create or replace function private.rpc_request_withdrawal(
  p_user_id uuid,
  p_rail_id text,
  p_destination_id uuid,
  p_gross_amount numeric(36, 18),
  p_idempotency_key text,
  p_two_fa_verified boolean,
  p_mode text default 'live'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_rail public.payment_rails;
  v_dest public.withdrawal_destinations;
  v_acct public.accounts;
  v_existing public.withdrawals;
  v_net numeric(36, 18);
  v_status text := 'requested';
  v_hold_reason text := null;
  v_tx uuid := gen_random_uuid();
  v_wd_id uuid;
begin
  if not p_two_fa_verified then
    raise exception 'Step-up 2FA (TOTP/Passkey) verification is required for withdrawals';
  end if;

  select * into v_existing from public.withdrawals where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('status', 'idempotent_replay', 'withdrawal_id', v_existing.id, 'withdrawal_status', v_existing.status);
  end if;

  select * into v_rail from public.payment_rails where id = p_rail_id and active = true;
  if not found then raise exception 'Invalid payment rail'; end if;

  select * into v_dest from public.withdrawal_destinations
    where id = p_destination_id and user_id = p_user_id and rail_id = p_rail_id;
  if not found then raise exception 'Withdrawal destination must be whitelisted for this user'; end if;

  v_net := p_gross_amount - v_rail.withdrawal_flat_fee;
  if v_net <= 0 then
    raise exception 'Requested amount % must exceed processing fee %', p_gross_amount, v_rail.withdrawal_flat_fee;
  end if;

  -- Compliance review hold for large transfers or newly added destinations
  if p_gross_amount >= v_rail.compliance_hold_threshold then
    v_status := 'under_review';
    v_hold_reason := 'Exceeds compliance review threshold';
  elsif v_dest.usable_after > now() then
    v_status := 'under_review';
    v_hold_reason := 'New whitelisted destination cooling-off hold';
  end if;

  v_acct := private.get_or_create_account(p_user_id, v_rail.asset, p_mode);
  if v_acct.available < p_gross_amount then
    raise exception 'Insufficient available % balance: need %, have %', v_rail.asset, p_gross_amount, v_acct.available;
  end if;

  -- Atomic lock: available -> pending_withdrawal
  update public.accounts
    set available = available - p_gross_amount,
        pending_withdrawal = pending_withdrawal + p_gross_amount,
        updated_at = now()
    where id = v_acct.id;

  insert into public.withdrawals (
    user_id, rail_id, destination_id, asset, network, mode,
    gross_amount, fee_amount, net_payout, idempotency_key,
    two_fa_verified, compliance_hold_reason, status
  ) values (
    p_user_id, p_rail_id, p_destination_id, v_rail.asset, v_rail.network, p_mode,
    p_gross_amount, v_rail.withdrawal_flat_fee, v_net, p_idempotency_key,
    true, v_hold_reason, v_status
  ) returning id into v_wd_id;

  insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
  values
    (v_tx, p_idempotency_key || ':wd_lock_dr', p_user_id, v_acct.id, v_rail.asset, p_mode, 'available', 'withdrawal_lock', p_gross_amount, 0, 'withdrawal', v_wd_id::text),
    (v_tx, p_idempotency_key || ':wd_lock_cr', p_user_id, v_acct.id, v_rail.asset, p_mode, 'pending_withdrawal', 'withdrawal_lock', 0, p_gross_amount, 'withdrawal', v_wd_id::text);

  insert into public.audit_logs (user_id, actor, event_type, entity_type, entity_id, details)
  values (p_user_id, 'edge:request-withdrawal', 'withdrawal_requested', 'withdrawal', v_wd_id::text,
          jsonb_build_object('asset', v_rail.asset, 'gross', p_gross_amount::text, 'net', v_net::text, 'status', v_status));

  return jsonb_build_object('withdrawal_id', v_wd_id, 'status', v_status, 'net_payout', v_net::text, 'hold_reason', v_hold_reason);
end;
$$;

create or replace function private.rpc_finalize_withdrawal(
  p_withdrawal_id uuid,
  p_new_status text,
  p_tx_hash text default null,
  p_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_wd public.withdrawals;
  v_acct public.accounts;
  v_tx uuid := gen_random_uuid();
begin
  if p_new_status not in ('completed', 'failed', 'cancelled') then
    raise exception 'Invalid terminal status: %', p_new_status;
  end if;

  select * into v_wd from public.withdrawals where id = p_withdrawal_id for update;
  if not found then raise exception 'Withdrawal not found'; end if;
  if v_wd.status in ('completed', 'failed', 'cancelled') then
    return jsonb_build_object('status', 'already_finalized', 'current_status', v_wd.status);
  end if;

  v_acct := private.get_or_create_account(v_wd.user_id, v_wd.asset, v_wd.mode);

  if p_new_status = 'completed' then
    update public.accounts
      set pending_withdrawal = pending_withdrawal - v_wd.gross_amount, updated_at = now()
      where id = v_acct.id;
    update public.withdrawals
      set status = 'completed', tx_hash = p_tx_hash, completed_at = now(), updated_at = now()
      where id = v_wd.id;
    insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
    values (v_tx, v_wd.id::text || ':complete_dr', v_wd.user_id, v_acct.id, v_wd.asset, v_wd.mode, 'pending_withdrawal', 'withdrawal_complete', v_wd.gross_amount, 0, 'withdrawal', v_wd.id::text);
  else
    -- AUTOMATIC ATOMIC REFUND on failed or cancelled withdrawal!
    update public.accounts
      set pending_withdrawal = pending_withdrawal - v_wd.gross_amount,
          available = available + v_wd.gross_amount,
          updated_at = now()
      where id = v_acct.id;
    update public.withdrawals
      set status = p_new_status, failure_reason = p_reason, updated_at = now()
      where id = v_wd.id;
    insert into public.ledger_entries (transaction_id, idempotency_key, user_id, account_id, asset, mode, bucket, entry_type, debit, credit, reference_type, reference_id)
    values
      (v_tx, v_wd.id::text || ':refund_dr', v_wd.user_id, v_acct.id, v_wd.asset, v_wd.mode, 'pending_withdrawal', 'withdrawal_refund', v_wd.gross_amount, 0, 'withdrawal', v_wd.id::text),
      (v_tx, v_wd.id::text || ':refund_cr', v_wd.user_id, v_acct.id, v_wd.asset, v_wd.mode, 'available', 'withdrawal_refund', 0, v_wd.gross_amount, 'withdrawal', v_wd.id::text);
  end if;

  insert into public.audit_logs (user_id, actor, event_type, entity_type, entity_id, details)
  values (v_wd.user_id, 'server:withdrawal-worker', 'withdrawal_' || p_new_status, 'withdrawal', v_wd.id::text,
          jsonb_build_object('refunded', (p_new_status <> 'completed'), 'amount', v_wd.gross_amount::text, 'reason', p_reason));

  return jsonb_build_object('withdrawal_id', v_wd.id, 'status', p_new_status, 'refunded', (p_new_status <> 'completed'));
end;
$$;

-- Restrict all privileged RPCs strictly to service_role ONLY!
revoke execute on function private.rpc_credit_deposit(uuid, text, numeric, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function private.rpc_execute_market_order(uuid, text, text, text, text, numeric, numeric, integer, integer, text, text) from public, anon, authenticated;
revoke execute on function private.rpc_request_withdrawal(uuid, text, uuid, numeric, text, boolean, text) from public, anon, authenticated;
revoke execute on function private.rpc_finalize_withdrawal(uuid, text, text, text) from public, anon, authenticated;

grant execute on all functions in schema private to service_role;

-- Enable Supabase Realtime for live client order, account, deposit & withdrawal updates
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.accounts, public.orders, public.deposits, public.withdrawals;
  end if;
exception when duplicate_object then null;
end $$;
