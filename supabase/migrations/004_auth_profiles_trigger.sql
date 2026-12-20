-- ============================================================================
-- NexoPulse – Migration 004: Auto-create public.profiles on Supabase Auth Signup
-- Guarantees every newly registered auth.users account gets a matching row in
-- public.profiles server-side (even when email confirmation is required).
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(new.email, 'trader'), '@', 1));
  v_exp text := coalesce(new.raw_user_meta_data->>'experience_level', 'Intermediate');
  v_curr text := coalesce(new.raw_user_meta_data->>'base_currency', '$');
begin
  if v_exp not in ('Beginner', 'Intermediate', 'Advanced') then
    v_exp := 'Intermediate';
  end if;
  if v_curr not in ('$', '€', '£', '₹') then
    v_curr := '$';
  end if;

  insert into public.profiles (id, display_name, experience_level, base_currency, default_risk_pct, updated_at)
  values (new.id, v_name, v_exp, v_curr, 1.00, now())
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
