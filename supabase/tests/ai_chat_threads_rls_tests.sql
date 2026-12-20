-- ============================================================================
-- NexoPulse – Integration / RLS Isolation Test: ai_chat_threads & ai_chat_messages
-- Run inside a rolled-back transaction in Supabase SQL Editor.
-- ============================================================================

begin;

do $$
begin
  if not (select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'ai_chat_threads') then
    raise exception 'RLS not enabled on ai_chat_threads';
  end if;
  if not (select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'ai_chat_messages') then
    raise exception 'RLS not enabled on ai_chat_messages';
  end if;
  if has_table_privilege('anon', 'public.ai_chat_threads', 'SELECT')
     or has_table_privilege('anon', 'public.ai_chat_messages', 'SELECT') then
    raise exception 'anon unexpectedly has SELECT on AI chat tables';
  end if;
end $$;

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000c001', 'chat-a@nexopulse.test'),
  ('00000000-0000-0000-0000-00000000c002', 'chat-b@nexopulse.test')
on conflict (id) do nothing;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000c001","role":"authenticated"}';

insert into public.ai_chat_threads (id, user_id, title, asset_tags, is_pinned, last_message_preview, message_count)
values ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-00000000c001', 'BTC Breakout Plan', array['BTC','CRYPTO'], true, 'Check 4H liquidity sweep', 1);

insert into public.ai_chat_messages (thread_id, user_id, role, content)
values ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-00000000c001', 'user', '{"text":"Check 4H liquidity sweep"}'::jsonb);

-- Switch to User B: must see 0 rows & cannot inject messages into User A's thread
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000c002","role":"authenticated"}';

do $$
begin
  if (select count(*) from public.ai_chat_threads) <> 0 then raise exception 'User B leaked ai_chat_threads'; end if;
  if (select count(*) from public.ai_chat_messages) <> 0 then raise exception 'User B leaked ai_chat_messages'; end if;
  begin
    insert into public.ai_chat_messages (thread_id, user_id, role, content)
    values ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-00000000c002', 'user', '{"text":"Hijack attempt"}'::jsonb);
    raise exception 'Cross-tenant message insert should fail RLS';
  exception when insufficient_privilege then
    null;
  end;
end $$;

rollback;
