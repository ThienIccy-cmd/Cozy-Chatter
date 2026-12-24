alter table public.profiles
  add column if not exists custom_status_emoji text not null default '',
  add column if not exists custom_status_text text not null default '';

alter table public.server_members
  add column if not exists nickname text,
  add column if not exists timed_out_until timestamptz;

create table public.server_member_roles (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  primary key (server_id, user_id, role_id)
);

insert into public.server_member_roles (server_id, user_id, role_id)
select server_id, user_id, role_id
from public.server_members
where role_id is not null
on conflict do nothing;

create table public.profile_notes (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (owner_id, target_id),
  constraint profile_note_distinct check (owner_id <> target_id)
);

create or replace function public.has_server_permission(server uuid, permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.server_members sm
    join public.roles r on r.id = sm.role_id
    where sm.server_id = server
      and sm.user_id = auth.uid()
      and coalesce((r.permissions->>permission)::boolean, false)
  )
  or exists (
    select 1
    from public.server_member_roles smr
    join public.roles r on r.id = smr.role_id
    where smr.server_id = server
      and smr.user_id = auth.uid()
      and coalesce((r.permissions->>permission)::boolean, false)
  );
$$;

create or replace function public.get_mutual_friends(target uuid)
returns table(id uuid, name text, initial text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.initial, p.avatar_url
  from public.profiles p
  where p.id in (
    select case
      when f.requester_id = auth.uid() then f.addressee_id
      else f.requester_id
    end
    from public.friendships f
    where f.status = 'friend'
      and (f.requester_id = auth.uid() or f.addressee_id = auth.uid())
    intersect
    select case
      when f.requester_id = target then f.addressee_id
      else f.requester_id
    end
    from public.friendships f
    where f.status = 'friend'
      and (f.requester_id = target or f.addressee_id = target)
  );
$$;

alter table public.server_member_roles enable row level security;
alter table public.profile_notes enable row level security;

create policy "server member roles visible" on public.server_member_roles
  for select to authenticated
  using (is_server_member(server_id));

create policy "server member roles manage" on public.server_member_roles
  for all to authenticated
  using (has_server_permission(server_id, 'admin'))
  with check (has_server_permission(server_id, 'admin'));

create policy "profile notes own" on public.profile_notes
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "server members moderate" on public.server_members
  for update to authenticated
  using (has_server_permission(server_id, 'moderate') or has_server_permission(server_id, 'admin'))
  with check (has_server_permission(server_id, 'moderate') or has_server_permission(server_id, 'admin'));

create policy "server members moderate delete" on public.server_members
  for delete to authenticated
  using (has_server_permission(server_id, 'moderate') or has_server_permission(server_id, 'admin'));

revoke all on function public.get_mutual_friends(uuid) from public;
grant execute on function public.get_mutual_friends(uuid) to authenticated;
