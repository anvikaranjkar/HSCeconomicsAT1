begin;

create table if not exists public.economics_study_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (entry_id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  revision uuid not null,
  updated_at timestamptz not null,
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and coalesce(payload->>'kind', '') in ('checkpoint', 'note', 'highlight')
    and octet_length(payload::text) <= 30000
  ),
  primary key (user_id, entry_id)
);

alter table public.economics_study_entries enable row level security;
revoke all on public.economics_study_entries from public, anon, authenticated;
grant select, insert, update on public.economics_study_entries to authenticated;

drop policy if exists economics_read_own on public.economics_study_entries;
drop policy if exists economics_insert_own on public.economics_study_entries;
drop policy if exists economics_update_own on public.economics_study_entries;

create policy economics_read_own on public.economics_study_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy economics_insert_own on public.economics_study_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy economics_update_own on public.economics_study_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.economics_apply_study_entries(changes jsonb)
returns setof public.economics_study_entries
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  item jsonb;
  key text;
  expected_revision uuid;
begin
  if owner_id is null then
    raise exception 'Sign in to sync' using errcode = '42501';
  end if;

  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 25 then
    raise exception 'Send up to 25 changes at a time' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(changes) loop
    key := item->>'entry_id';
    expected_revision := (item->>'base')::uuid;

    if expected_revision is null then
      insert into public.economics_study_entries (user_id, entry_id, revision, updated_at, payload)
      values (owner_id, key, (item->>'revision')::uuid, (item->>'updated_at')::timestamptz, item->'payload')
      on conflict (user_id, entry_id) do nothing;
    else
      update public.economics_study_entries
         set revision = (item->>'revision')::uuid,
             updated_at = (item->>'updated_at')::timestamptz,
             payload = item->'payload'
       where user_id = owner_id and entry_id = key and revision = expected_revision;
    end if;

    return query select * from public.economics_study_entries
      where user_id = owner_id and entry_id = key;
  end loop;
end;
$$;

revoke execute on function public.economics_apply_study_entries(jsonb) from public, anon;
grant execute on function public.economics_apply_study_entries(jsonb) to authenticated;

commit;
