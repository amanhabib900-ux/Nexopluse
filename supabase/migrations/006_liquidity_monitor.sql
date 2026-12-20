-- ============================================================================
-- NexoPulse – Migration 006: Liquidity Monitor Snapshots & Alerts
-- Strict RLS: snapshots readable by authenticated/anon (public market data),
-- written ONLY by service_role Edge Functions/proxies. Alerts strictly per-user.
-- ============================================================================

create table if not exists public.liquidity_snapshots (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  asset_class text not null check (asset_class in ('crypto', 'metal')),
  source text not null,
  best_bid numeric(36, 18),
  best_ask numeric(36, 18),
  mid_price numeric(36, 18),
  spread_bps numeric(18, 6),
  book_condition text not null default 'normal'
    check (book_condition in ('normal', 'locked', 'crossed', 'empty')),
  obi numeric(10, 6) not null default 0,
  bid_depth_10 numeric(36, 18) not null default 0,
  ask_depth_10 numeric(36, 18) not null default 0,
  slippage_50k_bps numeric(18, 6),
  captured_at timestamptz not null default now()
);

create index if not exists idx_liquidity_snapshots_symbol_time
  on public.liquidity_snapshots (symbol, captured_at desc);
create index if not exists idx_liquidity_snapshots_asset_class
  on public.liquidity_snapshots (asset_class, captured_at desc);

alter table public.liquidity_snapshots enable row level security;
revoke all on public.liquidity_snapshots from anon, authenticated;
grant select on public.liquidity_snapshots to anon, authenticated;

drop policy if exists "liquidity_snapshots_read_all" on public.liquidity_snapshots;
create policy "liquidity_snapshots_read_all" on public.liquidity_snapshots
  for select to anon, authenticated
  using (true);

-- User-specific liquidity / spread alerts
create table if not exists public.liquidity_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  metric text not null check (metric in ('spread_bps', 'obi', 'slippage_bps')),
  operator text not null check (operator in ('>', '<')),
  threshold numeric(18, 6) not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_liquidity_alerts_user_id
  on public.liquidity_alerts (user_id, created_at desc);

alter table public.liquidity_alerts enable row level security;
revoke all on public.liquidity_alerts from anon;
grant select, insert, update, delete on public.liquidity_alerts to authenticated;

drop policy if exists "liquidity_alerts_select_own" on public.liquidity_alerts;
create policy "liquidity_alerts_select_own" on public.liquidity_alerts
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "liquidity_alerts_insert_own" on public.liquidity_alerts;
create policy "liquidity_alerts_insert_own" on public.liquidity_alerts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "liquidity_alerts_update_own" on public.liquidity_alerts;
create policy "liquidity_alerts_update_own" on public.liquidity_alerts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "liquidity_alerts_delete_own" on public.liquidity_alerts;
create policy "liquidity_alerts_delete_own" on public.liquidity_alerts
  for delete to authenticated
  using ((select auth.uid()) = user_id);
