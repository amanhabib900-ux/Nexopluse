-- ============================================================================
-- NexoPulse – RLS Smoke Tests: strategies, backtest_runs, backtest_trades,
-- and watchlist_stars (run inside a rolled-back transaction in SQL Editor).
-- ============================================================================

begin;

-- Verify RLS is enabled on all four tables
do $$
declare
  tbl text;
  enabled boolean;
begin
  foreach tbl in array array['strategies', 'backtest_runs', 'backtest_trades', 'watchlist_stars'] loop
    select relrowsecurity into enabled
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = tbl;
    if enabled is distinct from true then
      raise exception 'RLS is NOT enabled on public.%', tbl;
    end if;
  end loop;
end $$;

-- Verify anon has zero privileges on financial/strategy/star tables
do $$
declare
  tbl text;
  has_priv boolean;
begin
  foreach tbl in array array['strategies', 'backtest_runs', 'backtest_trades', 'watchlist_stars'] loop
    select has_table_privilege('anon', 'public.' || tbl, 'SELECT')
        or has_table_privilege('anon', 'public.' || tbl, 'INSERT')
        or has_table_privilege('anon', 'public.' || tbl, 'UPDATE')
        or has_table_privilege('anon', 'public.' || tbl, 'DELETE')
      into has_priv;
    if has_priv then
      raise exception 'anon unexpectedly holds privilege on public.%', tbl;
    end if;
  end loop;
end $$;

-- Verify cross-user isolation using two simulated authenticated UUIDs
insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000a001', 'rls-a@nexopulse.test'),
  ('00000000-0000-0000-0000-00000000b002', 'rls-b@nexopulse.test')
on conflict (id) do nothing;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000a001","role":"authenticated"}';

insert into public.watchlist_stars (user_id, symbol, asset_class, sort_order)
values ('00000000-0000-0000-0000-00000000a001', 'BTC/USDT', 'crypto', 0);

insert into public.strategies (id, user_id, name, asset, timeframe, strategy_json)
values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000a001', 'RLS Test', 'BTC/USDT', '1H', '{}'::jsonb);

insert into public.backtest_runs (id, strategy_id, user_id, asset, timeframe, initial_capital, metrics_json)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000a001', 'BTC/USDT', '1H', 10000, '{}'::jsonb);

insert into public.backtest_trades (run_id, user_id, trade_seq, trade_ref, side, entry_index, exit_index, entry_time, exit_time, entry_price, exit_price, size, gross_pnl, fees, net_pnl, pnl_pct, exit_reason, duration_bars)
values ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-00000000a001', 1, 'T-1', 'LONG', 10, 15, now() - interval '5 hours', now(), 95000, 96500, 0.1, 150, 19.15, 130.85, 1.377, 'TP1', 5);

-- Switch to User B: must see 0 rows across all 4 tables
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000b002","role":"authenticated"}';

do $$
begin
  if (select count(*) from public.strategies) <> 0 then raise exception 'User B leaked strategies'; end if;
  if (select count(*) from public.backtest_runs) <> 0 then raise exception 'User B leaked backtest_runs'; end if;
  if (select count(*) from public.backtest_trades) <> 0 then raise exception 'User B leaked backtest_trades'; end if;
  if (select count(*) from public.watchlist_stars) <> 0 then raise exception 'User B leaked watchlist_stars'; end if;
end $$;

-- User B attempting to attach a trade to User A's run must fail RLS
do $$
begin
  begin
    insert into public.backtest_trades (run_id, user_id, trade_seq, trade_ref, side, entry_index, exit_index, entry_time, exit_time, entry_price, exit_price, size, gross_pnl, fees, net_pnl, pnl_pct, exit_reason, duration_bars)
    values ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-00000000b002', 2, 'T-2', 'LONG', 1, 2, now() - interval '1 hour', now(), 100, 101, 1, 1, 0, 1, 1, 'TP1', 1);
    raise exception 'Cross-tenant backtest_trades insert should have been blocked by RLS';
  exception when insufficient_privilege then
    null; -- expected RLS rejection
  end;
end $$;

rollback;
