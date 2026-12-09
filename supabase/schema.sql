-- Til We Walk database. Paste the whole file into the Supabase SQL Editor and run it once.
-- Every table has Row Level Security on: only approved members can read the group's data.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  timezone text not null,
  max_members int not null default 15,
  invites_open boolean not null default true,
  created_at timestamptz not null default now()
);

-- Kept apart from groups so only the owner can read the invite token.
create table public.group_invites (
  group_id uuid primary key references public.groups on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '')
);

create table public.ceremonies (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  day date not null
);

create table public.members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  department text not null default '' check (char_length(department) <= 60),
  ceremony_id uuid not null references public.ceremonies,
  timezone text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'removed')),
  notify text not null default 'all' check (notify in ('all', 'mine', 'off')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.snaps (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('photo', 'video')),
  media_key text not null unique,
  thumb_key text not null unique,
  bytes bigint not null default 0 check (bytes >= 0),
  caption text not null default '' check (char_length(caption) <= 200),
  throwback boolean not null default false,
  taken_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index snaps_order on public.snaps (group_id, taken_on desc, created_at desc);

create table public.reactions (
  snap_id uuid not null references public.snaps on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  primary key (snap_id, user_id)
);

create table public.replies (
  id uuid primary key default gen_random_uuid(),
  snap_id uuid not null references public.snaps on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index replies_snap on public.replies (snap_id, created_at);

create table public.bucket_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  done_snap_id uuid references public.snaps on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  day date not null
);

-- No direct reads at all: list_capsules() hides the contents until the day.
create table public.capsules (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  media_kind text check (media_kind in ('photo', 'video')),
  media_key text unique,
  bytes bigint not null default 0 check (bytes >= 0),
  created_at timestamptz not null default now(),
  check (body <> '' or media_key is not null)
);

create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null
);

-- Stops the same notification going out twice. Server only.
create table public.notification_log (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  day date not null,
  primary key (user_id, kind, day)
);

------------------------------------------------------------------ helpers

create function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members
    where group_id = g and user_id = auth.uid() and status = 'approved');
$$;

create function public.is_owner(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members
    where group_id = g and user_id = auth.uid() and status = 'approved' and role = 'owner');
$$;

create function public.can_see_snap(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.snaps where id = s and public.is_member(group_id));
$$;

-- Uploads live under <group>/<user>/..., so nobody can claim someone else's file.
create function public.is_my_key(g uuid, k text) returns boolean
language sql stable set search_path = '' as $$
  select k like g::text || '/' || auth.uid()::text || '/%';
$$;

create function public.stamp_snap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare today date;
begin
  select (now() at time zone timezone)::date into today from public.groups where id = new.group_id;
  new.created_at := now();
  if not new.throwback then
    new.taken_on := today;
  elsif new.taken_on > today then
    raise exception 'That date is in the future.';
  end if;
  return new;
end $$;
create trigger stamp_snap before insert on public.snaps
  for each row execute function public.stamp_snap();

create function public.check_member_ceremony() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.ceremonies where id = new.ceremony_id and group_id = new.group_id) then
    raise exception 'Pick a ceremony from your group.';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown timezone.';
  end if;
  return new;
end $$;
create trigger check_member_ceremony before insert or update on public.members
  for each row execute function public.check_member_ceremony();

------------------------------------------------------------------ actions

-- One group per deployment: the first person to sign in and create it owns it.
create function public.create_group(p_name text, p_timezone text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare g uuid; c uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform pg_advisory_xact_lock(2027);
  if exists (select 1 from public.groups) then
    raise exception 'This app already has its group. Ask the owner for an invite link.';
  end if;
  insert into public.groups (name, timezone) values (p_name, p_timezone) returning id into g;
  insert into public.group_invites (group_id) values (g);
  insert into public.ceremonies (group_id, label, day) values
    (g, 'Vet Med and Nursing', '2027-05-11'),
    (g, 'Business and Engineering', '2027-05-12'),
    (g, 'Arts, Education and Graduate Studies', '2027-05-13');
  insert into public.ceremonies (group_id, label, day)
    values (g, 'Science', '2027-05-14') returning id into c;
  insert into public.members (group_id, user_id, display_name, department, ceremony_id, timezone, role, status)
    values (g, auth.uid(), p_display_name, 'Computer Science', c, p_timezone, 'owner', 'approved');
  return g;
end $$;

create function public.group_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups);
$$;

create function public.invite_preview(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', g.name, 'ceremonies',
    (select jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'day', c.day) order by c.day)
     from public.ceremonies c where c.group_id = g.id))
  from public.group_invites i join public.groups g on g.id = i.group_id
  where i.token = p_token and g.invites_open;
$$;

create function public.request_join(p_token text, p_display_name text, p_department text, p_ceremony uuid, p_timezone text)
returns void language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select gr.id into g from public.group_invites i join public.groups gr on gr.id = i.group_id
    where i.token = p_token and gr.invites_open;
  if g is null then raise exception 'This invite link no longer works.'; end if;
  if (select count(*) from public.members where group_id = g and status = 'pending') >= 50 then
    raise exception 'Too many requests are waiting. Ask the owner to review them.';
  end if;
  insert into public.members (group_id, user_id, display_name, department, ceremony_id, timezone)
    values (g, auth.uid(), p_display_name, p_department, p_ceremony, p_timezone)
    on conflict (group_id, user_id) do nothing;
end $$;

create function public.set_member_status(p_group uuid, p_user uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(p_group) then raise exception 'Only the owner can do that.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own status.'; end if;
  if p_status not in ('approved', 'removed') then raise exception 'Unknown status.'; end if;
  perform 1 from public.groups where id = p_group for update;
  if p_status = 'approved' and
    (select count(*) from public.members where group_id = p_group and status = 'approved' and user_id <> p_user)
      >= (select max_members from public.groups where id = p_group) then
    raise exception 'The group is full.';
  end if;
  update public.members set status = p_status where group_id = p_group and user_id = p_user;
end $$;

create function public.reset_invite(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not public.is_owner(p_group) then raise exception 'Only the owner can do that.'; end if;
  update public.group_invites set token = replace(gen_random_uuid()::text, '-', '')
    where group_id = p_group returning token into t;
  return t;
end $$;

-- Sealed until midnight (group time) on the recipient's own ceremony day.
-- Even the sender cannot reread it before then.
create function public.list_capsules(p_group uuid)
returns table (id uuid, user_id uuid, recipient_id uuid, opens_on date, is_open boolean,
  body text, media_kind text, media_key text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.user_id, c.recipient_id, ce.day, o.is_open,
    case when o.is_open then c.body end,
    case when o.is_open then c.media_kind end,
    case when o.is_open then c.media_key end,
    c.created_at
  from public.capsules c
  join public.groups g on g.id = c.group_id
  join public.members m on m.group_id = c.group_id and m.user_id = c.recipient_id
  join public.ceremonies ce on ce.id = m.ceremony_id
  cross join lateral (select (now() at time zone g.timezone)::date >= ce.day as is_open) o
  where c.group_id = p_group and public.is_member(p_group)
    and auth.uid() in (c.user_id, c.recipient_id)
  order by c.created_at desc;
$$;

-- The sender can take a capsule back. Returns its file so the server can delete that too.
create function public.delete_capsule(p_id uuid) returns text
language sql security definer set search_path = '' as $$
  delete from public.capsules where id = p_id and user_id = auth.uid() and public.is_member(group_id)
  returning media_key;
$$;

create function public.storage_used() returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(bytes) from public.snaps), 0)::bigint
       + coalesce((select sum(bytes) from public.capsules), 0)::bigint;
$$;

-- A phone belongs to whoever signed in on it last.
create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

------------------------------------------------------------------ privacy rules

alter table public.groups enable row level security;
alter table public.group_invites enable row level security;
alter table public.ceremonies enable row level security;
alter table public.members enable row level security;
alter table public.snaps enable row level security;
alter table public.reactions enable row level security;
alter table public.replies enable row level security;
alter table public.bucket_items enable row level security;
alter table public.milestones enable row level security;
alter table public.capsules enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_log enable row level security;

create policy read on public.groups for select using (public.is_member(id));
create policy edit on public.groups for update using (public.is_owner(id));
create policy read on public.group_invites for select using (public.is_owner(group_id));
create policy read on public.ceremonies for select using (public.is_member(group_id));
create policy edit on public.ceremonies for update using (public.is_owner(group_id));

-- You always see your own row (so a pending person knows they are pending).
-- Members see everyone but the waiting list, which only the owner sees.
create policy read on public.members for select using (
  user_id = auth.uid()
  or (public.is_member(group_id) and status <> 'pending')
  or public.is_owner(group_id));
create policy edit on public.members for update
  using (user_id = auth.uid() and public.is_member(group_id));

create policy read on public.snaps for select using (public.is_member(group_id));
create policy add on public.snaps for insert with check (
  user_id = auth.uid() and public.is_member(group_id)
  and public.is_my_key(group_id, media_key) and public.is_my_key(group_id, thumb_key));
create policy remove on public.snaps for delete using (
  public.is_member(group_id) and (user_id = auth.uid() or public.is_owner(group_id)));

create policy read on public.reactions for select using (public.can_see_snap(snap_id));
create policy add on public.reactions for insert with check (user_id = auth.uid() and public.can_see_snap(snap_id));
create policy edit on public.reactions for update using (user_id = auth.uid() and public.can_see_snap(snap_id));
create policy remove on public.reactions for delete using (user_id = auth.uid() and public.can_see_snap(snap_id));

create policy read on public.replies for select using (public.can_see_snap(snap_id));
create policy add on public.replies for insert with check (user_id = auth.uid() and public.can_see_snap(snap_id));
create policy remove on public.replies for delete using (user_id = auth.uid() and public.can_see_snap(snap_id));

create policy read on public.bucket_items for select using (public.is_member(group_id));
create policy add on public.bucket_items for insert with check (user_id = auth.uid() and public.is_member(group_id));
create policy edit on public.bucket_items for update using (public.is_member(group_id));
create policy remove on public.bucket_items for delete using (
  public.is_member(group_id) and (user_id = auth.uid() or public.is_owner(group_id)));

create policy read on public.milestones for select using (public.is_member(group_id));
create policy add on public.milestones for insert with check (user_id = auth.uid() and public.is_member(group_id));
create policy remove on public.milestones for delete using (
  public.is_member(group_id) and (user_id = auth.uid() or public.is_owner(group_id)));

create policy add on public.capsules for insert with check (
  user_id = auth.uid() and public.is_member(group_id)
  and exists (select 1 from public.members m where m.group_id = capsules.group_id
    and m.user_id = capsules.recipient_id and m.status = 'approved')
  and (media_key is null or public.is_my_key(group_id, media_key)));

create policy mine on public.push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Start from nothing, then grant only what the app uses.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.groups, public.group_invites, public.ceremonies, public.members, public.snaps,
  public.reactions, public.replies, public.bucket_items, public.milestones,
  public.push_subscriptions to authenticated;
grant update (name, invites_open) on public.groups to authenticated;
grant update (label, day) on public.ceremonies to authenticated;
grant update (display_name, department, ceremony_id, timezone, notify) on public.members to authenticated;
grant insert (group_id, kind, media_key, thumb_key, bytes, caption, throwback, taken_on), delete on public.snaps to authenticated;
grant insert (snap_id, emoji, user_id), update (snap_id, user_id, emoji), delete on public.reactions to authenticated;
grant insert (snap_id, body), delete on public.replies to authenticated;
grant insert (group_id, title), update (done_snap_id, done_at), delete on public.bucket_items to authenticated;
grant insert (group_id, title, day), delete on public.milestones to authenticated;
grant insert (group_id, recipient_id, body, media_kind, media_key, bytes) on public.capsules to authenticated;
grant delete on public.push_subscriptions to authenticated;

grant execute on function public.is_member(uuid), public.is_owner(uuid), public.can_see_snap(uuid),
  public.is_my_key(uuid, text), public.create_group(text, text, text), public.group_exists(),
  public.invite_preview(text), public.request_join(text, text, text, uuid, text),
  public.set_member_status(uuid, uuid, text), public.reset_invite(uuid), public.list_capsules(uuid),
  public.delete_capsule(uuid), public.storage_used(), public.save_push(text, text, text) to authenticated;

grant select on public.groups, public.members, public.ceremonies, public.snaps to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select, insert, delete on public.notification_log to service_role;
