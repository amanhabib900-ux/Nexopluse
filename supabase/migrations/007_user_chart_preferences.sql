-- ============================================================================
-- NexoPulse – Migration 007: User Chart & Liquidity Overlay Preferences (RLS)
-- Stores per-user overlay toggles (Heatmap, Walls, VPVR Nodes, Spread Corridor,
-- Performance Mode) strictly isolated per authenticated user.
-- ============================================================================

create table if not exists public.user_chart_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_symbol text not null default 'BTC/USDT',
  show_heatmap boolean not null default true,
  show_walls boolean not null default true,
  wall_multiplier integer not null default 3 check (wall_multiplier in (2, 3, 5)),
  spoofing_filter boolean not null default true,
  show_volume_nodes boolean not null default true,
  show_spread_corridor boolean not null default true,
  performance_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_chart_preferences enable row level security;
revoke all on public.user_chart_preferences from anon;
grant select, insert, update, delete on public.user_chart_preferences to authenticated;

drop policy if exists "ucp_select_own" on public.user_chart_preferences;
create policy "ucp_select_own" on public.user_chart_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ucp_insert_own" on public.user_chart_preferences;
create policy "ucp_insert_own" on public.user_chart_preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ucp_update_own" on public.user_chart_preferences;
create policy "ucp_update_own" on public.user_chart_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ucp_delete_own" on public.user_chart_preferences;
create policy "ucp_delete_own" on public.user_chart_preferences
  for delete to authenticated
  using ((select auth.uid()) = user_id);
