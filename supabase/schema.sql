-- NexoPulse – Complete Supabase Postgres Schema & Strict Row Level Security (RLS)
-- Project: NexoPulse (ref: sglzqkxamuiiptkpkrvu, region: ap-south-1)
-- Safe to paste & run directly in Supabase SQL Editor.

-- 1. Profiles (user preferences; never used for admin authorization)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  experience_level text not null default 'Intermediate'
    check (experience_level in ('Beginner', 'Intermediate', 'Advanced')),
  base_currency text not null default '$'
    check (base_currency in ('$', '€', '£', '₹')),
  default_risk_pct numeric(5, 2) not null default 1.00
    check (default_risk_pct > 0 and default_risk_pct <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Watchlists / Starred Markets
create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  created_at timestamptz not null default now(),
  unique (user_id, symbol)
);

create index if not exists idx_watchlists_user_id on public.watchlists (user_id);
alter table public.watchlists enable row level security;
revoke all on public.watchlists from anon;
grant select, insert, delete on public.watchlists to authenticated;

create policy "watchlists_select_own" on public.watchlists
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "watchlists_insert_own" on public.watchlists
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "watchlists_delete_own" on public.watchlists
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Custom Price Alerts
create table if not exists public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  condition text not null check (condition in ('above', 'below')),
  target_price numeric(18, 6) not null check (target_price > 0),
  note text default '',
  active boolean not null default true,
  triggered boolean not null default false,
  triggered_price numeric(18, 6),
  triggered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_price_alerts_user_id on public.price_alerts (user_id);
alter table public.price_alerts enable row level security;
revoke all on public.price_alerts from anon;
grant select, insert, update, delete on public.price_alerts to authenticated;

create policy "alerts_select_own" on public.price_alerts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "alerts_insert_own" on public.price_alerts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "alerts_update_own" on public.price_alerts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "alerts_delete_own" on public.price_alerts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Trading Journal Entries
create table if not exists public.journal_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  category text not null check (category in ('stocks', 'forex', 'crypto', 'commodities')),
  direction text not null check (direction in ('Long', 'Short')),
  entry_price numeric(18, 6) not null,
  exit_price numeric(18, 6) not null,
  position_size numeric(18, 6) not null,
  stop_loss numeric(18, 6),
  fees numeric(18, 4) not null default 0,
  trade_date date not null default current_date,
  strategy text default '',
  emotion text default '',
  rating integer check (rating between 1 and 5),
  notes text default '',
  lesson text default '',
  screenshot_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_journal_trades_user_id on public.journal_trades (user_id);
alter table public.journal_trades enable row level security;
revoke all on public.journal_trades from anon;
grant select, insert, update, delete on public.journal_trades to authenticated;

create policy "journal_select_own" on public.journal_trades
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "journal_insert_own" on public.journal_trades
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "journal_update_own" on public.journal_trades
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "journal_delete_own" on public.journal_trades
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Paper Trading Orders (Virtual Sandbox, Manual Confirmation Required)
create table if not exists public.paper_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_order_id text not null,
  symbol text not null,
  side text not null check (side in ('BUY', 'SELL')),
  order_type text not null check (order_type in ('market', 'limit', 'stop-loss', 'take-profit')),
  qty numeric(18, 8) not null check (qty > 0),
  price numeric(18, 6) not null check (price > 0),
  stop_loss numeric(18, 6),
  take_profit numeric(18, 6),
  fee numeric(18, 4) not null default 0,
  realized_pnl numeric(18, 4) not null default 0,
  status text not null check (status in ('OPEN', 'FILLED', 'CANCELLED')),
  confirmed_by_user boolean not null default true,
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_paper_orders_user_id on public.paper_orders (user_id);
alter table public.paper_orders enable row level security;
revoke all on public.paper_orders from anon;
grant select, insert, update on public.paper_orders to authenticated;

create policy "paper_orders_select_own" on public.paper_orders
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "paper_orders_insert_own" on public.paper_orders
  for insert to authenticated
  with check ((select auth.uid()) = user_id and confirmed_by_user = true);

create policy "paper_orders_update_own" on public.paper_orders
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 6. Billing / UPI Verification Requests
-- Visitors/users may only INSERT 'pending_verification'; only server/admin may mark 'verified'.
create table if not exists public.billing_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  payer_email text default '',
  plan_id text not null check (plan_id in ('pro', 'elite')),
  cycle text not null check (cycle in ('monthly', 'annual')),
  payment_method text not null,
  amount_usd numeric(10, 2) not null,
  utr_reference text default '',
  status text not null default 'pending_verification'
    check (status in ('pending_verification', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_billing_records_user_id on public.billing_records (user_id);
alter table public.billing_records enable row level security;
revoke all on public.billing_records from anon;
revoke all on public.billing_records from authenticated;
grant insert on public.billing_records to anon, authenticated;
grant select on public.billing_records to authenticated;

create policy "billing_select_own" on public.billing_records
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "billing_insert_pending" on public.billing_records
  for insert to anon, authenticated
  with check (
    status = 'pending_verification'
    and (
      ((select auth.uid()) is null and user_id is null)
      or ((select auth.uid()) = user_id)
    )
  );

-- 7. Website Contact / Inquiry Form Submissions
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  email text not null,
  phone text default '',
  topic text not null default 'General Inquiry'
    check (topic in ('General Inquiry', 'Pro Plan / UPI Verification', 'Technical Support', 'Feature Request', 'Exchange Integration', 'Partnership')),
  symbol text default '',
  message text not null,
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_inquiries_user_id on public.inquiries (user_id);
create index if not exists idx_inquiries_created_at on public.inquiries (created_at desc);
alter table public.inquiries enable row level security;
revoke all on public.inquiries from anon;
revoke all on public.inquiries from authenticated;
grant insert on public.inquiries to anon, authenticated;
grant select on public.inquiries to authenticated;

create policy "inquiries_insert_validated" on public.inquiries
  for insert to anon, authenticated
  with check (
    status = 'new'
    and char_length(trim(name)) between 1 and 120
    and char_length(trim(email)) between 5 and 200
    and char_length(trim(message)) between 3 and 4000
    and (
      ((select auth.uid()) is null and user_id is null)
      or ((select auth.uid()) = user_id)
    )
  );

create policy "inquiries_select_own" on public.inquiries
  for select to authenticated
  using ((select auth.uid()) = user_id);
