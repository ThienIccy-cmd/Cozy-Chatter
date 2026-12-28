-- Private channels, and who may manage channels and roles
create or replace function public.is_server_admin(server uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from servers where id = server and owner_id = auth.uid())
      or has_server_permission(server, 'admin');
$$;

create or replace function public.can_manage_channels(server uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_server_admin(server) or has_server_permission(server, 'channels');
$$;

create table if not exists public.channel_roles (
  channel_id uuid not null references public.channels(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  primary key (channel_id, role_id)
);

create or replace function public.can_see(server uuid, channel uuid, private boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select is_server_member(server) and (
    not private
    or can_manage_channels(server)
    or exists (
      select 1 from channel_roles cr
      where cr.channel_id = channel and (
        exists (select 1 from server_members m where m.server_id = server and m.user_id = auth.uid() and m.role_id = cr.role_id)
        or exists (select 1 from server_member_roles r where r.server_id = server and r.user_id = auth.uid() and r.role_id = cr.role_id)
      )
    )
  );
$$;

create or replace function public.can_see_channel(channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select can_see(server_id, id, is_private) from channels where id = channel), false);
$$;

alter table public.channel_roles enable row level security;
drop policy if exists "channel roles visible" on public.channel_roles;
create policy "channel roles visible" on public.channel_roles for select to authenticated
  using (can_see_channel(channel_id));
drop policy if exists "channel roles manage" on public.channel_roles;
create policy "channel roles manage" on public.channel_roles for all to authenticated
  using (can_manage_channels((select server_id from channels where id = channel_id)))
  with check (can_manage_channels((select server_id from channels where id = channel_id)));

drop policy if exists "channels visible" on public.channels;
create policy "channels visible" on public.channels for select to authenticated
  using (can_see(server_id, id, is_private));
drop policy if exists "channels manage" on public.channels;
create policy "channels manage" on public.channels for all to authenticated
  using (can_manage_channels(server_id)) with check (can_manage_channels(server_id));

drop policy if exists "messages visible" on public.messages;
create policy "messages visible" on public.messages for select to authenticated using (
  (conversation_id is not null and is_conversation_member(conversation_id))
  or (channel_id is not null and can_see_channel(channel_id))
);
drop policy if exists "messages create" on public.messages;
create policy "messages create" on public.messages for insert to authenticated with check (
  author_id = auth.uid() and (
    (conversation_id is not null and is_conversation_member(conversation_id))
    or (channel_id is not null and can_see_channel(channel_id))
  )
);

drop policy if exists "roles manage" on public.roles;
create policy "roles manage" on public.roles for all to authenticated
  using (is_server_admin(server_id)) with check (is_server_admin(server_id));

create or replace function public.guard_member_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.role_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.role_id is not distinct from old.role_id and new.server_id = old.server_id then return new; end if;
  if is_server_admin(new.server_id) then return new; end if;
  if exists (select 1 from roles where id = new.role_id and server_id = new.server_id and builtin and name = 'Member') then return new; end if;
  raise exception 'not allowed to assign this role';
end $$;
drop trigger if exists guard_member_role on public.server_members;
create trigger guard_member_role before insert or update on public.server_members
  for each row execute procedure public.guard_member_role();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'channel_roles') then
    alter publication supabase_realtime add table public.channel_roles;
  end if;
end $$;

drop policy if exists "servers update" on public.servers;
create policy "servers update" on public.servers for update to authenticated
  using (is_server_admin(id)) with check (is_server_admin(id));

create or replace function public.guard_server_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.owner_id is distinct from old.owner_id and old.owner_id <> auth.uid() then
    raise exception 'only the owner can transfer this server';
  end if;
  return new;
end $$;
drop trigger if exists guard_server_owner on public.servers;
create trigger guard_server_owner before update on public.servers
  for each row execute procedure public.guard_server_owner();
