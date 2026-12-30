-- Immutable workspace versions. The composite key is a compare-and-swap guard.
create table public.workspace_versions (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  created_at timestamptz not null default now(),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and
    payload @> '{"version":1}' and octet_length(payload::text) <= 8388608),
  primary key(owner, revision)
);
alter table public.workspace_versions enable row level security;
revoke all on public.workspace_versions from anon, authenticated;
grant select,insert on public.workspace_versions to authenticated;
create policy version_owner_read on public.workspace_versions for select to authenticated using (owner=(select auth.uid()));
create policy version_owner_insert on public.workspace_versions for insert to authenticated with check (owner=(select auth.uid()));

create table public.automation_events (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_key text not null,
  created_at timestamptz not null default now(),
  status text not null check(status in ('reserved','delivered','uncertain','synced')),
  primary key(owner,event_key)
);
alter table public.automation_events enable row level security;
revoke all on public.automation_events from anon, authenticated;
grant select,insert,update(status) on public.automation_events to authenticated;
create policy event_owner on public.automation_events for all to authenticated
using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
