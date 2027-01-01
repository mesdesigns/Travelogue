-- Run in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to run again after updates.
--
-- 1. travelogue_data: one row per person holds their whole Travelogue data (the cloud copy used for sync).
-- 2. Travel partners: one-time invite links pair two accounts (one partner each). Everything goes through the
--    functions below, never through direct table access, so nobody can list other people's accounts or invites.
-- 3. shared_trips: trips two linked partners edit together.
-- 4. delete_my_account: lets a signed-in person remove their own account (the browser app cannot delete auth users).
-- Row-level security plus these functions are what make the public anon key safe to ship in the web app.

-- ---------------------------------------------------------------------------------------------------------------
-- Synced data
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.travelogue_data (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb       not null check (pg_column_size(data) < 8000000), -- keeps one account from filling the database
  rev        integer     not null default 1, -- compare-and-swap counter: stops two devices overwriting each other
  updated_at timestamptz not null default now()
);

alter table public.travelogue_data enable row level security;
-- Newer Supabase projects do not expose new tables to the API roles automatically; without this every request is "permission denied".
-- Safe: the policies below still limit each person to their own row, and anon gets nothing.
grant select, insert, update, delete on public.travelogue_data to authenticated;

drop policy if exists "read own data"   on public.travelogue_data;
drop policy if exists "insert own data" on public.travelogue_data;
drop policy if exists "update own data" on public.travelogue_data;
drop policy if exists "delete own data" on public.travelogue_data;
create policy "read own data"   on public.travelogue_data for select to authenticated using (auth.uid() = user_id);
create policy "insert own data" on public.travelogue_data for insert to authenticated with check (auth.uid() = user_id);
create policy "update own data" on public.travelogue_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own data" on public.travelogue_data for delete to authenticated using (auth.uid() = user_id);

create or replace function public.travelogue_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists travelogue_touch on public.travelogue_data;
create trigger travelogue_touch before update on public.travelogue_data for each row execute function public.travelogue_touch();

-- ---------------------------------------------------------------------------------------------------------------
-- Travel partners
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.partner_invites (
  code       text primary key,
  inviter    uuid not null unique references auth.users (id) on delete cascade, -- one open invite per person
  expires_at timestamptz not null
);

create table if not exists public.partnerships (
  user_a     uuid not null unique references auth.users (id) on delete cascade, -- the person who invited
  user_b     uuid not null unique references auth.users (id) on delete cascade, -- the person who joined
  created_at timestamptz not null default now(),
  check (user_a <> user_b)
);

-- No policies on purpose: with row-level security on and no policy, direct access is denied for everyone.
alter table public.partner_invites enable row level security;
alter table public.partnerships    enable row level security;
revoke all on public.partner_invites, public.partnerships from anon, authenticated;

-- The name a partner sees is the display name the person chose in the app (stored in their account's user metadata).
-- It is never derived from the email address: a partner must not learn part of an address the person did not share.
create or replace function public.partner_name(p_user uuid) returns text
language sql security definer set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:]]', ' ', 'g')), 40), ''), 'Partner')
  from auth.users u where u.id = p_user
$$;
revoke all on function public.partner_name(uuid) from public, anon, authenticated;

-- Profile pictures: one small square picture per person (a base64 image data URL made by the app, 256x256).
-- Only the owner's own functions write it; a travel partner reads it through get_partner below. No direct table access.
create table if not exists public.profile_pictures (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  image      text        not null check (char_length(image) <= 150000 and image ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'),
  updated_at timestamptz not null default now()
);
alter table public.profile_pictures enable row level security;
revoke all on public.profile_pictures from anon, authenticated;

-- Sets the caller's picture; null (or empty) removes it.
create or replace function public.set_my_picture(p_image text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  if p_image is null or p_image = '' then
    delete from public.profile_pictures where user_id = me;
  else
    insert into public.profile_pictures (user_id, image) values (me, p_image)
    on conflict (user_id) do update set image = excluded.image, updated_at = now();
  end if;
end $$;
revoke all on function public.set_my_picture(text) from public, anon;
grant execute on function public.set_my_picture(text) to authenticated;

-- Creates (or replaces) the caller's one-time invite and returns its code. Valid for 7 days.
create or replace function public.create_partner_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); new_code text;
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('travelogue-partners'));
  if exists (select 1 from public.partnerships where me in (user_a, user_b)) then
    raise exception 'already-linked' using errcode = 'P0001';
  end if;
  new_code := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  delete from public.partner_invites where inviter = me or expires_at < now();
  insert into public.partner_invites (code, inviter, expires_at) values (new_code, me, now() + interval '7 days');
  return new_code;
end $$;

-- Joins the caller to the person who made the invite. Returns the new partner's display name.
create or replace function public.accept_partner_invite(invite_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); inv public.partner_invites;
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('travelogue-partners'));
  select * into inv from public.partner_invites where code = invite_code and expires_at > now();
  if not found then raise exception 'invite-invalid' using errcode = 'P0001'; end if;
  if inv.inviter = me then raise exception 'own-invite' using errcode = 'P0001'; end if;
  if exists (select 1 from public.partnerships where me in (user_a, user_b) or inv.inviter in (user_a, user_b)) then
    raise exception 'already-linked' using errcode = 'P0001';
  end if;
  insert into public.partnerships (user_a, user_b) values (inv.inviter, me);
  delete from public.partner_invites where inviter in (me, inv.inviter);
  return public.partner_name(inv.inviter);
end $$;

-- { "status": "joined", "name": "…", "avatar": "data:image/…" | null } | { "status": "waiting" } | { "status": "none" }
create or replace function public.get_partner() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid;
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  select case when user_a = me then user_b else user_a end into other from public.partnerships where me in (user_a, user_b);
  if other is not null then return jsonb_build_object('status', 'joined', 'name', public.partner_name(other),
      'avatar', (select image from public.profile_pictures where user_id = other));
  end if;
  if exists (select 1 from public.partner_invites where inviter = me and expires_at > now()) then
    return jsonb_build_object('status', 'waiting');
  end if;
  return jsonb_build_object('status', 'none');
end $$;

-- Unlinks the caller's partner and cancels their open invite. Either side can do this.
create or replace function public.remove_partner() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid;
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  select case when user_a = me then user_b else user_a end into other from public.partnerships where me in (user_a, user_b);
  delete from public.partnerships where me in (user_a, user_b);
  delete from public.partner_invites where inviter = me;
  -- The shared copies go away; each person keeps their own local copy of the trips (the apps stop sharing them).
  delete from public.shared_trips where owner in (me, other);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Shared trips: one row per shared trip, readable and editable by its owner and the owner's travel partner.
-- A delete is a tombstone (deleted = true) so the partner's app learns about it. Rows vanish when the link ends.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.shared_trips (
  trip_id    text primary key check (char_length(trip_id) between 1 and 64),
  owner      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb       not null check (pg_column_size(data) < 4000000),
  rev        integer     not null default 1, -- compare-and-swap counter, as in travelogue_data
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.are_partners(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.partnerships where (user_a = a and user_b = b) or (user_a = b and user_b = a))
$$;
revoke all on function public.are_partners(uuid, uuid) from public, anon;
grant execute on function public.are_partners(uuid, uuid) to authenticated;

create or replace function public.shared_trips_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.owner = old.owner; -- the owner never changes, whoever edits
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists shared_trips_guard on public.shared_trips;
create trigger shared_trips_guard before update on public.shared_trips for each row execute function public.shared_trips_guard();

alter table public.shared_trips enable row level security;
drop policy if exists "read shared trips"   on public.shared_trips;
drop policy if exists "insert own shared"   on public.shared_trips;
drop policy if exists "update shared trips" on public.shared_trips;
create policy "read shared trips"   on public.shared_trips for select to authenticated
  using (auth.uid() = owner or public.are_partners(owner, auth.uid()));
create policy "insert own shared"   on public.shared_trips for insert to authenticated
  with check (auth.uid() = owner);
create policy "update shared trips" on public.shared_trips for update to authenticated
  using (auth.uid() = owner or public.are_partners(owner, auth.uid()))
  with check (auth.uid() = owner or public.are_partners(owner, auth.uid()));
revoke all on public.shared_trips from anon, authenticated;
grant select, insert, update on public.shared_trips to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Activity photos: one row per photo, so both partners can add pictures without overwriting each other. You see your own,
-- and your partner's on trips that are shared right now. A delete empties the picture and keeps the row as a marker.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.activity_photos (
  owner       uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id          text    not null check (char_length(id) between 1 and 64),
  trip_id     text    not null check (char_length(trip_id) between 1 and 64),
  activity_id text    not null check (char_length(activity_id) between 1 and 64),
  added_at    bigint  not null,
  data        text    check (char_length(data) <= 700000 and data ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'),
  deleted     boolean not null default false,
  primary key (owner, id),
  check (deleted = (data is null))
);

create or replace function public.photo_visible(p_owner uuid, p_trip text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select auth.uid() = p_owner or (public.are_partners(p_owner, auth.uid())
    and exists (select 1 from public.shared_trips s where s.trip_id = p_trip and not s.deleted))
$$;
revoke all on function public.photo_visible(uuid, text) from public, anon;
grant execute on function public.photo_visible(uuid, text) to authenticated;

alter table public.activity_photos enable row level security;
drop policy if exists "read photos"       on public.activity_photos;
drop policy if exists "insert own photos" on public.activity_photos;
drop policy if exists "remove photos"     on public.activity_photos;
drop policy if exists "delete own photos" on public.activity_photos;
create policy "read photos"       on public.activity_photos for select to authenticated using (public.photo_visible(owner, trip_id));
create policy "insert own photos" on public.activity_photos for insert to authenticated with check (auth.uid() = owner);
-- The only change allowed is deleting (see the column grant and the check above).
create policy "remove photos"     on public.activity_photos for update to authenticated
  using (public.photo_visible(owner, trip_id)) with check (public.photo_visible(owner, trip_id) and deleted);
create policy "delete own photos" on public.activity_photos for delete to authenticated using (auth.uid() = owner);
revoke all on public.activity_photos from anon, authenticated;
grant select, insert, delete on public.activity_photos to authenticated;
grant update (deleted, data) on public.activity_photos to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Account deletion. Cascades to travelogue_data, invites and partnerships.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not-signed-in' using errcode = '28000'; end if;
  delete from auth.users where id = me;
end $$;

revoke all on function public.create_partner_invite(), public.accept_partner_invite(text), public.get_partner(),
  public.remove_partner(), public.delete_my_account() from public, anon;
grant execute on function public.create_partner_invite(), public.accept_partner_invite(text), public.get_partner(),
  public.remove_partner(), public.delete_my_account() to authenticated;
