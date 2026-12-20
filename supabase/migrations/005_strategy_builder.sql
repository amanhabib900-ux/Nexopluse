-- ============================================================================
-- NexoPulse – Migration 005: Natural-Language Strategy Builder & Backtests
-- Strict RLS: users can ONLY SELECT, INSERT, UPDATE, and DELETE their own rows.
-- ============================================================================

create table if not exists public.strategies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  natural_language_prompt text not null default '',
  asset text not null,
  timeframe text not null check (timeframe in ('1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M', '1h', '4h')),
  strategy_json jsonb not null,
  graph_layout_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_strategies_user_id on public.strategies (user_id, updated_at desc);

alter table public.strategies enable row level security;
revoke all on public.strategies from anon;
grant select, insert, update, delete on public.strategies to authenticated;

drop policy if exists "strategies_select_own" on public.strategies;
create policy "strategies_select_own" on public.strategies
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "strategies_insert_own" on public.strategies;
create policy "strategies_insert_own" on public.strategies
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "strategies_update_own" on public.strategies;
create policy "strategies_update_own" on public.strategies
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "strategies_delete_own" on public.strategies;
create policy "strategies_delete_own" on public.strategies
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Backtest Run History
create table if not exists public.backtest_runs (
  id uuid primary key default gen_random_uuid(),
  strategy_id uuid references public.strategies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  date_range jsonb not null default '{}'::jsonb,
  initial_capital numeric(18, 2) not null check (initial_capital > 0),
  fees_pct numeric(8, 4) not null default 0.10 check (fees_pct >= 0 and fees_pct <= 10),
  slippage_pct numeric(8, 4) not null default 0.05 check (slippage_pct >= 0 and slippage_pct <= 10),
  metrics_json jsonb not null,
  trades_json jsonb not null default '[]'::jsonb,
  equity_curve_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_backtest_runs_user_id on public.backtest_runs (user_id, created_at desc);
create index if not exists idx_backtest_runs_strategy_id on public.backtest_runs (strategy_id, created_at desc);

alter table public.backtest_runs enable row level security;
revoke all on public.backtest_runs from anon;
grant select, insert, delete on public.backtest_runs to authenticated;

drop policy if exists "backtest_runs_select_own" on public.backtest_runs;
create policy "backtest_runs_select_own" on public.backtest_runs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "backtest_runs_insert_own" on public.backtest_runs;
create policy "backtest_runs_insert_own" on public.backtest_runs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "backtest_runs_delete_own" on public.backtest_runs;
create policy "backtest_runs_delete_own" on public.backtest_runs
  for delete to authenticated
  using ((select auth.uid()) = user_id);
