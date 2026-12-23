create extension if not exists pgcrypto;

create type friendship_status as enum ('pending', 'friend', 'blocked');
create type conversation_kind as enum ('dm', 'group');
create type channel_kind as enum ('text', 'voice');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null,
  initial text not null,
  avatar_url text,
  bio text,
  status text not null default 'Trực tuyến',
  presence text not null default 'online',
  role text not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'light',
  saver boolean not null default false,
  reduce_motion boolean not null default false,
  font_size integer not null default 14,
  compact boolean not null default false,
  notify_desktop boolean not null default true,
  notify_sound boolean not null default true,
  language text not null default 'vi',
  mic_sensitivity integer not null default 60,
  notify_map jsonb not null default '{}'::jsonb,
  glass_opacity numeric not null default 0.55
);

create table public.friendships (
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  constraint friendship_distinct check (requester_id <> addressee_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind conversation_kind not null,
  name text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table public.servers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  name text not null,
  icon text,
  label text not null,
  icon_url text,
  accent text not null default '#7c3aed',
  description text,
  privacy text not null default 'public',
  require_verified boolean not null default false,
  default_notifications text not null default 'all',
  created_at timestamptz not null default now()
);

create table public.server_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.server_members (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid,
  folder_id uuid references public.server_folders(id) on delete set null,
  position integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null,
  color text,
  builtin boolean not null default false,
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.server_members
  add constraint server_members_role_fk foreign key (role_id) references public.roles(id) on delete set null;

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null,
  kind channel_kind not null,
  is_private boolean not null default false,
  topic text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.server_bans (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  reason text,
  banned_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.channels(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  text text not null,
  type text,
  kind text,
  reply_to_id uuid references public.messages(id) on delete set null,
  attachment jsonb,
  sticker jsonb,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  constraint message_target check (
    (channel_id is not null and conversation_id is null) or
    (channel_id is null and conversation_id is not null)
  )
);

create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.channel_reads (
  channel_id uuid not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);

create table public.channel_categories (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category channel_kind not null,
  collapsed boolean not null default false,
  primary key (server_id, user_id, category)
);

create or replace function public.is_server_member(server uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from server_members where server_id = server and user_id = auth.uid());
$$;

create or replace function public.is_conversation_member(conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from conversation_members where conversation_id = conversation and user_id = auth.uid());
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, initial)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'user'), '@', 1)),
    upper(left(coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'U'), '@', 1)), 1))
  )
  on conflict (id) do update set email = excluded.email;
  insert into public.preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.create_server(config jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  new_server_id uuid := gen_random_uuid();
  member_role uuid;
  server_row public.servers%rowtype;
  channel_row jsonb;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;

  insert into public.servers (
    id, owner_id, name, icon, label, icon_url, accent, description,
    privacy, require_verified, default_notifications
  ) values (
    new_server_id,
    auth.uid(),
    config->>'name',
    config->>'icon',
    upper(left(config->>'name', 1)),
    config->>'icon_url',
    coalesce(config->>'accent', '#7c3aed'),
    config->>'description',
    coalesce(config->>'privacy', 'public'),
    coalesce((config->>'require_verified')::boolean, false),
    coalesce(config->>'default_notifications', 'all')
  ) returning * into server_row;

  insert into public.roles (server_id, name, color, builtin, permissions)
  values
    (new_server_id, 'Admin', '#f87171', true, '{"view":true,"channels":true,"invite":true,"pin":true,"moderate":true,"admin":true}'::jsonb),
    (new_server_id, 'Mod', '#60a5fa', true, '{"view":true,"channels":true,"invite":true,"pin":true,"moderate":true,"admin":false}'::jsonb),
    (new_server_id, 'Member', null, true, '{"view":true,"channels":false,"invite":true,"pin":false,"moderate":false,"admin":false}'::jsonb);

  select id into member_role from public.roles
  where server_id = new_server_id and name = 'Member';

  insert into public.server_members (server_id, user_id, role_id)
  values (new_server_id, auth.uid(), member_role);

  for channel_row in select value from jsonb_array_elements(coalesce(config->'channels', '[]'::jsonb))
  loop
    insert into public.channels (server_id, name, kind, is_private, topic)
    values (
      new_server_id,
      channel_row->>'name',
      (channel_row->>'kind')::channel_kind,
      coalesce((channel_row->>'is_private')::boolean, false),
      channel_row->>'topic'
    );
  end loop;

  return jsonb_build_object(
    'server', to_jsonb(server_row),
    'channels', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]'::jsonb)
      from public.channels c where c.server_id = new_server_id
    ),
    'roles', (
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb)
      from public.roles r where r.server_id = new_server_id
    )
  );
end;
$$;

create or replace function public.create_dm(other_user uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  conversation_id uuid;
begin
  if auth.uid() is null or other_user = auth.uid() then raise exception 'invalid user'; end if;

  select c.id into conversation_id
  from public.conversations c
  join public.conversation_members me on me.conversation_id = c.id and me.user_id = auth.uid()
  join public.conversation_members other on other.conversation_id = c.id and other.user_id = other_user
  where c.kind = 'dm'
  limit 1;

  if conversation_id is not null then return conversation_id; end if;

  conversation_id := gen_random_uuid();
  insert into public.conversations (id, kind, created_by)
  values (conversation_id, 'dm', auth.uid());
  insert into public.conversation_members (conversation_id, user_id)
  values (conversation_id, auth.uid()), (conversation_id, other_user);
  return conversation_id;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute procedure public.set_updated_at();
create trigger friendships_updated_at before update on public.friendships
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.servers enable row level security;
alter table public.server_folders enable row level security;
alter table public.server_members enable row level security;
alter table public.roles enable row level security;
alter table public.channels enable row level security;
alter table public.server_bans enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.channel_reads enable row level security;
alter table public.channel_categories enable row level security;

create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "profiles self update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "preferences own" on public.preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "friendships visible" on public.friendships for select to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());
create policy "friendships create" on public.friendships for insert to authenticated with check (requester_id = auth.uid());
create policy "friendships update" on public.friendships for update to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid()) with check (requester_id = auth.uid() or addressee_id = auth.uid());
create policy "friendships delete" on public.friendships for delete to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "conversations visible" on public.conversations for select to authenticated using (is_conversation_member(id));
create policy "conversations create" on public.conversations for insert to authenticated with check (created_by = auth.uid());
create policy "conversation members visible" on public.conversation_members for select to authenticated using (is_conversation_member(conversation_id));
create policy "conversation members create" on public.conversation_members for insert to authenticated with check (user_id = auth.uid() or is_conversation_member(conversation_id));

create policy "servers visible" on public.servers for select to authenticated using (is_server_member(id));
create policy "servers create" on public.servers for insert to authenticated with check (owner_id = auth.uid());
create policy "servers update" on public.servers for update to authenticated using (is_server_member(id)) with check (is_server_member(id));
create policy "server folders own" on public.server_folders for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "server members visible" on public.server_members for select to authenticated using (is_server_member(server_id));
create policy "server members create" on public.server_members for insert to authenticated with check (user_id = auth.uid());
create policy "server members update" on public.server_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "server members delete" on public.server_members for delete to authenticated using (user_id = auth.uid());
create policy "roles visible" on public.roles for select to authenticated using (is_server_member(server_id));
create policy "roles manage" on public.roles for all to authenticated using (is_server_member(server_id)) with check (is_server_member(server_id));
create policy "channels visible" on public.channels for select to authenticated using (is_server_member(server_id));
create policy "channels manage" on public.channels for all to authenticated using (is_server_member(server_id)) with check (is_server_member(server_id));
create policy "bans visible" on public.server_bans for select to authenticated using (is_server_member(server_id));
create policy "bans manage" on public.server_bans for all to authenticated using (is_server_member(server_id)) with check (is_server_member(server_id));

create policy "messages visible" on public.messages for select to authenticated using (
  (conversation_id is not null and is_conversation_member(conversation_id)) or
  (channel_id is not null and is_server_member((select server_id from channels where id = channel_id)))
);
create policy "messages create" on public.messages for insert to authenticated with check (
  author_id = auth.uid() and (
    (conversation_id is not null and is_conversation_member(conversation_id)) or
    (channel_id is not null and is_server_member((select server_id from channels where id = channel_id)))
  )
);
create policy "messages update" on public.messages for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "messages delete" on public.messages for delete to authenticated using (author_id = auth.uid());
create policy "reactions own" on public.message_reactions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "channel reads own" on public.channel_reads for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "categories own" on public.channel_categories for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter publication supabase_realtime add table public.messages, public.friendships, public.conversation_members, public.server_members;
