-- Real invites. Joining a server now only works through join_with_invite().
create table if not exists public.server_invites (
  code text primary key,
  server_id uuid not null references public.servers(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  expiry text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.server_invites enable row level security;
drop policy if exists "invites visible" on public.server_invites;
create policy "invites visible" on public.server_invites for select to authenticated using (is_server_member(server_id));
drop policy if exists "invites delete" on public.server_invites;
create policy "invites delete" on public.server_invites for delete to authenticated
  using (created_by = auth.uid() or is_server_admin(server_id));

create or replace function public.create_invite(server uuid, lifetime text)
returns text language plpgsql security definer set search_path = public as $$
declare
  result text;
  raw text;
  span interval;
begin
  if not is_server_member(server) then raise exception 'not a member'; end if;
  if lifetime not in ('30m', '1h', '1d', '7d', 'never') then raise exception 'bad lifetime'; end if;
  span := case lifetime when '30m' then interval '30 minutes' when '1h' then interval '1 hour'
    when '1d' then interval '1 day' when '7d' then interval '7 days' end;
  -- Reopening the dialog reuses a code that still has at least half its life left
  select code into result from server_invites
    where server_id = server and created_by = auth.uid() and expiry = lifetime
      and (expires_at is null or expires_at > now() + span / 2)
    limit 1;
  if result is not null then return result; end if;
  raw := replace(gen_random_uuid()::text, '-', '');
  result := substr(raw, 1, 3) || '-' || substr(raw, 4, 3) || '-' || substr(raw, 7, 3);
  insert into server_invites (code, server_id, created_by, expiry, expires_at)
    values (result, server, auth.uid(), lifetime, now() + span);
  return result;
end $$;

-- What an invite leads to, or no row if it is invalid, expired or you are banned
create or replace function public.invite_preview(invite text)
returns table (server_id uuid, name text, description text, accent text, members bigint, joined boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.description, s.accent,
    (select count(*) from server_members m where m.server_id = s.id),
    is_server_member(s.id)
  from server_invites i join servers s on s.id = i.server_id
  where auth.uid() is not null and i.code = lower(invite)
    and (i.expires_at is null or i.expires_at > now())
    and not exists (select 1 from server_bans b where b.server_id = s.id and b.user_id = auth.uid());
$$;

create or replace function public.join_with_invite(invite text)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select p.server_id into target from invite_preview(invite) p;
  if target is null then raise exception 'invalid or expired invite'; end if;
  insert into server_members (server_id, user_id, role_id)
    values (target, auth.uid(), (select id from roles where server_id = target and builtin and name = 'Member' limit 1))
    on conflict (server_id, user_id) do nothing;
  return target;
end $$;

revoke execute on function public.create_invite(uuid, text), public.invite_preview(text), public.join_with_invite(text) from public, anon;
grant execute on function public.create_invite(uuid, text), public.invite_preview(text), public.join_with_invite(text) to authenticated;

-- Close the side doors: no adding yourself directly, and no moving your row to another server
drop policy if exists "server members create" on public.server_members;
create or replace function public.guard_member_identity()
returns trigger language plpgsql as $$
begin
  if new.server_id <> old.server_id or new.user_id <> old.user_id then
    raise exception 'a membership cannot be moved';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_identity on public.server_members;
create trigger guard_member_identity before update on public.server_members
  for each row execute procedure public.guard_member_identity();
