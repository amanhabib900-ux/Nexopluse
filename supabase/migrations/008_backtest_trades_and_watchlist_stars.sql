-- ============================================================================
-- NexoPulse – Migration 008: Normalized backtest_trades, watchlist_stars,
-- strategies updated_at trigger, and backtest_runs metadata columns.
-- Strict RLS: users can ONLY access their own rows; anon fully revoked.
-- Exact numeric(36, 18) storage for all prices, sizes, fees, and P&L.
-- ============================================================================

-- 1) Ensure strategies has an auto-updating updated_at trigger
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_strategies_updated_at on public.strategies;
create trigger trg_strategies_updated_at
  before update on public.strategies
  for each row
  execute function public.tg_set_updated_at();

-- 2) Enrich backtest_runs idempotently with queryable asset/timeframe/timing columns
alter table public.backtest_runs
  add column if not exists asset text,
  add column if not exists timeframe text,
  add column if not exists duration_ms numeric(12, 3),
  add column if not exists worker_mode text not null default 'web_worker'
    check (worker_mode in ('web_worker', 'main_thread_fallback', 'server'));

create index if not exists idx_backtest_runs_asset_tf
  on public.backtest_runs (user_id, asset, timeframe, created_at desc);

-- 3) Normalized backtest_trades table (one row per simulated fill)
create table if not exists public.backtest_trades (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.backtest_runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  trade_seq integer not null check (trade_seq >= 1),
  trade_ref text not null,
  side text not null check (side in ('LONG', 'SHORT')),
  entry_index integer not null check (entry_index >= 0),
  exit_index integer not null check (exit_index >= entry_index),
  entry_time timestamptz not null,
  exit_time timestamptz not null,
  entry_price numeric(36, 18) not null check (entry_price > 0),
  exit_price numeric(36, 18) not null check (exit_price > 0),
  size numeric(36, 18) not null check (size > 0),
  gross_pnl numeric(36, 18) not null,
  fees numeric(36, 18) not null default 0 check (fees >= 0),
  net_pnl numeric(36, 18) not null,
  pnl_pct numeric(18, 6) not null,
  exit_reason text not null,
  duration_bars integer not null check (duration_bars >= 1),
  created_at timestamptz not null default now(),
  unique (run_id, trade_seq)
);

create index if not exists idx_backtest_trades_run_seq
  on public.backtest_trades (run_id, trade_seq);
create index if not exists idx_backtest_trades_user_id
  on public.backtest_trades (user_id, created_at desc);

alter table public.backtest_trades enable row level security;
revoke all on public.backtest_trades from anon;
grant select, insert, delete on public.backtest_trades to authenticated;

drop policy if exists "backtest_trades_select_own" on public.backtest_trades;
create policy "backtest_trades_select_own" on public.backtest_trades
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "backtest_trades_insert_own" on public.backtest_trades;
create policy "backtest_trades_insert_own" on public.backtest_trades
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.backtest_runs r
      where r.id = run_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "backtest_trades_delete_own" on public.backtest_trades;
create policy "backtest_trades_delete_own" on public.backtest_trades
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4) Per-user watchlist_stars table (Crypto, Gold, Silver, Stocks, FX)
create table if not exists public.watchlist_stars (
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null check (char_length(trim(symbol)) between 1 and 24),
  asset_class text not null default 'crypto'
    check (asset_class in ('crypto', 'metal', 'stock', 'forex', 'commodity')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, symbol)
);

create index if not exists idx_watchlist_stars_user_sort
  on public.watchlist_stars (user_id, sort_order, created_at desc);

alter table public.watchlist_stars enable row level security;
revoke all on public.watchlist_stars from anon;
grant select, insert, update, delete on public.watchlist_stars to authenticated;

drop policy if exists "watchlist_stars_select_own" on public.watchlist_stars;
create policy "watchlist_stars_select_own" on public.watchlist_stars
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "watchlist_stars_insert_own" on public.watchlist_stars;
create policy "watchlist_stars_insert_own" on public.watchlist_stars
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "watchlist_stars_update_own" on public.watchlist_stars;
create policy "watchlist_stars_update_own" on public.watchlist_stars
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "watchlist_stars_delete_own" on public.watchlist_stars;
create policy "watchlist_stars_delete_own" on public.watchlist_stars
  for delete to authenticated
  using ((select auth.uid()) = user_id);
