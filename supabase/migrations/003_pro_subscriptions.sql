-- ============================================================================
-- NexoPulse – Migration 003: Pro Subscriptions, QR/UTR Verification & Realtime
-- Ensures users can NEVER self-upgrade subscription_tier or forge UTR status.
-- Both manual UPI/UTR verification AND Stripe/Razorpay webhooks converge on
-- the same public.profiles.subscription_tier & public.subscriptions rows.
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Extend public.profiles with subscription fields (idempotent)
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists subscription_tier text not null default 'free'
    check (subscription_tier in ('free', 'pro')),
  add column if not exists plan_type text
    check (plan_type in ('monthly', 'annual')),
  add column if not exists pro_expires_at timestamptz;

-- Column-level privileges: users may ONLY update harmless preference fields.
-- subscription_tier, plan_type, and pro_expires_at are service_role / RPC ONLY.
revoke update on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, experience_level, base_currency, default_risk_pct, updated_at)
  on public.profiles to authenticated;

-- Defense-in-depth trigger blocking any non-service_role mutation of tier columns
create or replace function private.guard_profile_subscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) is distinct from 'service_role'
     and current_setting('app.allow_subscription_update', true) is distinct from 'on' then
    if new.subscription_tier is distinct from old.subscription_tier
       or new.plan_type is distinct from old.plan_type
       or new.pro_expires_at is distinct from old.pro_expires_at then
      raise exception 'Subscription fields can only be modified by server-side verification.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_subscription on public.profiles;
create trigger trg_guard_profile_subscription
  before update on public.profiles
  for each row execute function private.guard_profile_subscription();

-- ----------------------------------------------------------------------------
-- 2. public.subscriptions table (canonical history + Realtime subscription row)
-- ----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  subscription_tier text not null default 'free'
    check (subscription_tier in ('free', 'pro')),
  plan_type text
    check (plan_type in ('monthly', 'annual')),
  provider text
    check (provider in ('upi_utr', 'stripe', 'razorpay')),
  provider_subscription_id text,
  pro_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. public.payment_verifications (UTR + gateway payment log with UNIQUE UTR)
-- ----------------------------------------------------------------------------
create table if not exists public.payment_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_type text not null check (plan_type in ('monthly', 'annual')),
  amount numeric(18, 2) not null check (amount > 0),
  currency text not null default 'INR' check (currency in ('INR', 'USD')),
  amount_usd numeric(18, 2) not null check (amount_usd > 0),
  fx_rate_inr numeric(12, 4),
  utr_number text not null unique,
  payment_provider text not null default 'upi_utr'
    check (payment_provider in ('upi_utr', 'stripe', 'razorpay')),
  provider_ref text,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  notes text default '',
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  constraint utr_format_chk check (utr_number ~ '^[A-Z0-9]{12,64}$')
);

create index if not exists idx_payment_verifications_user_id
  on public.payment_verifications (user_id, created_at desc);
create index if not exists idx_payment_verifications_status
  on public.payment_verifications (status, created_at desc);

alter table public.payment_verifications enable row level security;
revoke all on public.payment_verifications from anon, authenticated;
grant select on public.payment_verifications to authenticated;
grant insert (user_id, plan_type, amount, currency, amount_usd, fx_rate_inr, utr_number, payment_provider, notes)
  on public.payment_verifications to authenticated;

drop policy if exists "pv_select_own" on public.payment_verifications;
create policy "pv_select_own" on public.payment_verifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Users may only submit their own PENDING manual UPI UTR row; cannot forge verified/rejected
drop policy if exists "pv_insert_own_pending" on public.payment_verifications;
create policy "pv_insert_own_pending" on public.payment_verifications
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and verified_at is null
    and payment_provider = 'upi_utr'
  );

-- ----------------------------------------------------------------------------
-- 4. Atomic Server-Side RPCs (service_role ONLY)
-- ----------------------------------------------------------------------------
create or replace function private.rpc_submit_utr_verification(
  p_user_id uuid,
  p_plan_type text,
  p_amount numeric,
  p_currency text,
  p_amount_usd numeric,
  p_fx_rate_inr numeric,
  p_utr_number text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utr text := upper(regexp_replace(coalesce(p_utr_number, ''), '\s+', '', 'g'));
  v_row public.payment_verifications%rowtype;
begin
  if p_plan_type not in ('monthly', 'annual') then
    raise exception 'Invalid plan_type: %', p_plan_type;
  end if;
  if v_utr !~ '^[A-Z0-9]{12,22}$' then
    raise exception 'INVALID_UTR_FORMAT: UTR must be 12 to 22 alphanumeric characters.';
  end if;

  insert into public.payment_verifications (
    user_id, plan_type, amount, currency, amount_usd, fx_rate_inr,
    utr_number, payment_provider, status
  ) values (
    p_user_id, p_plan_type, p_amount, p_currency, p_amount_usd, p_fx_rate_inr,
    v_utr, 'upi_utr', 'pending'
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'utr_number', v_row.utr_number,
    'plan_type', v_row.plan_type,
    'status', v_row.status,
    'amount', v_row.amount,
    'currency', v_row.currency,
    'created_at', v_row.created_at
  );
exception
  when unique_violation then
    raise exception 'DUPLICATE_UTR: This UTR number has already been submitted.';
end;
$$;

create or replace function private.rpc_verify_utr_and_unlock_pro(
  p_utr_number text,
  p_action text default 'verify',
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utr text := upper(regexp_replace(coalesce(p_utr_number, ''), '\s+', '', 'g'));
  v_pv public.payment_verifications%rowtype;
  v_existing_exp timestamptz;
  v_base_ts timestamptz;
  v_new_exp timestamptz;
begin
  select * into v_pv
  from public.payment_verifications
  where utr_number = v_utr
  for update;

  if not found then
    raise exception 'UTR_NOT_FOUND: No verification record for %', v_utr;
  end if;

  if v_pv.status = 'verified' then
    return jsonb_build_object(
      'id', v_pv.id,
      'user_id', v_pv.user_id,
      'status', 'verified',
      'idempotent', true,
      'verified_at', v_pv.verified_at
    );
  end if;

  if p_action = 'reject' then
    update public.payment_verifications
      set status = 'rejected',
          notes = coalesce(p_notes, notes),
          verified_at = now()
      where id = v_pv.id
      returning * into v_pv;

    return jsonb_build_object(
      'id', v_pv.id,
      'user_id', v_pv.user_id,
      'status', 'rejected',
      'notes', v_pv.notes
    );
  end if;

  -- Mark verified
  update public.payment_verifications
    set status = 'verified',
        notes = coalesce(p_notes, notes),
        verified_at = now()
    where id = v_pv.id
    returning * into v_pv;

  -- Compute extended expiration safely without losing remaining time
  select pro_expires_at into v_existing_exp
  from public.subscriptions
  where user_id = v_pv.user_id
  for update;

  v_base_ts := greatest(now(), coalesce(v_existing_exp, now()));
  v_new_exp := case
    when v_pv.plan_type = 'annual' then v_base_ts + interval '1 year'
    else v_base_ts + interval '1 month'
  end;

  perform set_config('app.allow_subscription_update', 'on', true);

  insert into public.subscriptions (user_id, subscription_tier, plan_type, provider, provider_subscription_id, pro_expires_at, updated_at)
  values (v_pv.user_id, 'pro', v_pv.plan_type, 'upi_utr', v_pv.utr_number, v_new_exp, now())
  on conflict (user_id) do update set
    subscription_tier = 'pro',
    plan_type = excluded.plan_type,
    provider = excluded.provider,
    provider_subscription_id = excluded.provider_subscription_id,
    pro_expires_at = excluded.pro_expires_at,
    updated_at = now();

  insert into public.profiles (id, subscription_tier, plan_type, pro_expires_at, updated_at)
  values (v_pv.user_id, 'pro', v_pv.plan_type, v_new_exp, now())
  on conflict (id) do update set
    subscription_tier = 'pro',
    plan_type = excluded.plan_type,
    pro_expires_at = excluded.pro_expires_at,
    updated_at = now();

  return jsonb_build_object(
    'id', v_pv.id,
    'user_id', v_pv.user_id,
    'utr_number', v_pv.utr_number,
    'status', 'verified',
    'subscription_tier', 'pro',
    'plan_type', v_pv.plan_type,
    'pro_expires_at', v_new_exp
  );
end;
$$;

-- Unified convergence RPC for Stripe & Razorpay signed webhooks
create or replace function private.rpc_activate_gateway_subscription(
  p_user_id uuid,
  p_plan_type text,
  p_provider text,
  p_provider_ref text,
  p_amount numeric,
  p_currency text,
  p_amount_usd numeric,
  p_pro_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref text := upper(regexp_replace(coalesce(p_provider_ref, ''), '\s+', '', 'g'));
  v_existing_exp timestamptz;
  v_new_exp timestamptz;
begin
  if p_plan_type not in ('monthly', 'annual') then
    raise exception 'Invalid plan_type: %', p_plan_type;
  end if;
  if p_provider not in ('stripe', 'razorpay') then
    raise exception 'Invalid provider: %', p_provider;
  end if;
  if char_length(v_ref) < 12 then
    v_ref := upper(p_provider) || '_' || lpad(v_ref, 12, '0');
  end if;

  -- Idempotency via payment_verifications UNIQUE(utr_number)
  insert into public.payment_verifications (
    user_id, plan_type, amount, currency, amount_usd,
    utr_number, payment_provider, provider_ref, status, verified_at, notes
  ) values (
    p_user_id, p_plan_type, p_amount, p_currency, p_amount_usd,
    v_ref, p_provider, p_provider_ref, 'verified', now(), 'Auto-verified via signed webhook'
  )
  on conflict (utr_number) do nothing;

  select pro_expires_at into v_existing_exp
  from public.subscriptions
  where user_id = p_user_id
  for update;

  v_new_exp := coalesce(
    p_pro_expires_at,
    case
      when p_plan_type = 'annual' then greatest(now(), coalesce(v_existing_exp, now())) + interval '1 year'
      else greatest(now(), coalesce(v_existing_exp, now())) + interval '1 month'
    end
  );

  perform set_config('app.allow_subscription_update', 'on', true);

  insert into public.subscriptions (user_id, subscription_tier, plan_type, provider, provider_subscription_id, pro_expires_at, updated_at)
  values (p_user_id, 'pro', p_plan_type, p_provider, p_provider_ref, v_new_exp, now())
  on conflict (user_id) do update set
    subscription_tier = 'pro',
    plan_type = excluded.plan_type,
    provider = excluded.provider,
    provider_subscription_id = excluded.provider_subscription_id,
    pro_expires_at = excluded.pro_expires_at,
    updated_at = now();

  insert into public.profiles (id, subscription_tier, plan_type, pro_expires_at, updated_at)
  values (p_user_id, 'pro', p_plan_type, v_new_exp, now())
  on conflict (id) do update set
    subscription_tier = 'pro',
    plan_type = excluded.plan_type,
    pro_expires_at = excluded.pro_expires_at,
    updated_at = now();

  return jsonb_build_object(
    'user_id', p_user_id,
    'provider', p_provider,
    'subscription_tier', 'pro',
    'plan_type', p_plan_type,
    'pro_expires_at', v_new_exp
  );
end;
$$;

revoke all on function private.rpc_submit_utr_verification(uuid, text, numeric, text, numeric, numeric, text) from public, anon, authenticated;
revoke all on function private.rpc_verify_utr_and_unlock_pro(text, text, text) from public, anon, authenticated;
revoke all on function private.rpc_activate_gateway_subscription(uuid, text, text, text, numeric, text, numeric, timestamptz) from public, anon, authenticated;

grant execute on function private.rpc_submit_utr_verification(uuid, text, numeric, text, numeric, numeric, text) to service_role;
grant execute on function private.rpc_verify_utr_and_unlock_pro(text, text, text) to service_role;
grant execute on function private.rpc_activate_gateway_subscription(uuid, text, text, text, numeric, text, numeric, timestamptz) to service_role;

-- ----------------------------------------------------------------------------
-- 5. Enable Supabase Realtime for instant client unlock (no page refresh)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'subscriptions'
  ) then
    alter publication supabase_realtime add table public.subscriptions;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'payment_verifications'
  ) then
    alter publication supabase_realtime add table public.payment_verifications;
  end if;
end $$;
