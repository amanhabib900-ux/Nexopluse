-- ============================================================================
-- NexoPulse – Migration 009: AI Chat Threads & History Switcher (Strict RLS)
-- Normalized, indexed tables scoped strictly to the authenticated user.
-- ============================================================================

create table if not exists public.ai_chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title varchar(120) not null default 'New Chat' check (char_length(trim(title)) between 1 and 120),
  asset_tags text[] not null default array[]::text[],
  is_pinned boolean not null default false,
  last_message_preview text not null default '',
  message_count integer not null default 0 check (message_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_threads_user_sort
  on public.ai_chat_threads (user_id, is_pinned desc, updated_at desc);
create index if not exists idx_ai_threads_asset_tags
  on public.ai_chat_threads using gin (asset_tags);
create index if not exists idx_ai_threads_updated_at
  on public.ai_chat_threads (updated_at desc);

create table if not exists public.ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.ai_chat_threads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_messages_thread_created
  on public.ai_chat_messages (thread_id, created_at asc);
create index if not exists idx_ai_messages_user_id
  on public.ai_chat_messages (user_id, created_at desc);

-- Auto-update updated_at trigger on ai_chat_threads
create or replace function public.tg_ai_threads_updated_at()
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

drop trigger if exists trg_ai_threads_updated_at on public.ai_chat_threads;
create trigger trg_ai_threads_updated_at
  before update on public.ai_chat_threads
  for each row
  execute function public.tg_ai_threads_updated_at();

-- Strict Row-Level Security (anon fully revoked; authenticated strictly own rows)
alter table public.ai_chat_threads enable row level security;
revoke all on public.ai_chat_threads from anon;
grant select, insert, update, delete on public.ai_chat_threads to authenticated;

drop policy if exists "ai_threads_select_own" on public.ai_chat_threads;
create policy "ai_threads_select_own" on public.ai_chat_threads
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ai_threads_insert_own" on public.ai_chat_threads;
create policy "ai_threads_insert_own" on public.ai_chat_threads
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_threads_update_own" on public.ai_chat_threads;
create policy "ai_threads_update_own" on public.ai_chat_threads
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_threads_delete_own" on public.ai_chat_threads;
create policy "ai_threads_delete_own" on public.ai_chat_threads
  for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.ai_chat_messages enable row level security;
revoke all on public.ai_chat_messages from anon;
grant select, insert, delete on public.ai_chat_messages to authenticated;

drop policy if exists "ai_messages_select_own" on public.ai_chat_messages;
create policy "ai_messages_select_own" on public.ai_chat_messages
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.ai_chat_threads t
      where t.id = thread_id and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "ai_messages_insert_own" on public.ai_chat_messages;
create policy "ai_messages_insert_own" on public.ai_chat_messages
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.ai_chat_threads t
      where t.id = thread_id and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "ai_messages_delete_own" on public.ai_chat_messages;
create policy "ai_messages_delete_own" on public.ai_chat_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id);
