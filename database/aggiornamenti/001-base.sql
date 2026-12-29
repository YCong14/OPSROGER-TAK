-- ROGER-TAK: prepara il database Supabase per le stanze condivise.
-- 1) Vai all'ULTIMA riga e scrivi il codice della tua squadra (almeno 8 caratteri).
-- 2) Incolla tutto nel SQL Editor di Supabase e premi Run. Si puo' rieseguire senza perdere le stanze.
-- Parti derivate da RO-TAK, Copyright (c) 2026 rice-evans, licenza MIT.
-- EN: sets up the Supabase database for shared rooms. 1) Go to the LAST line and write your team code (at least 8 characters).
-- 2) Paste everything into the Supabase SQL Editor and press Run. You can run it again without losing rooms.
-- Parts derived from RO-TAK, Copyright (c) 2026 rice-evans, MIT license.

create table if not exists public.rooms (
  code text primary key check (code ~ '^[a-z0-9-]{1,24}$'),
  map_path text, credit text, grid text,
  host_hash text, editor_hash text,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  last_active timestamptz not null default now()
);
create table if not exists public.marks (
  id uuid primary key,
  room text not null references public.rooms(code) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 400000),
  created_at timestamptz not null default now()
);
create index if not exists marks_room_idx on public.marks (room, created_at);
alter table public.rooms enable row level security;
alter table public.marks enable row level security;

-- codice squadra: si salva solo l'impronta, mai il testo
create table if not exists public.team_secret (
  one boolean primary key default true check (one),
  salt text not null, hash text not null
);
alter table public.team_secret enable row level security;
revoke all on public.team_secret from public, anon, authenticated;

create or replace function public.set_team_code(c text) returns text
language plpgsql security definer set search_path = public as $$
declare s text := gen_random_uuid()::text;
begin
  c := trim(coalesce(c, ''));
  if c = 'SCRIVI-QUI-IL-CODICE' then raise exception 'Scrivi il codice della tua squadra nell''ultima riga dello script'; end if;
  if length(c) < 8 then raise exception 'Il codice squadra deve avere almeno 8 caratteri'; end if;
  insert into public.team_secret (one, salt, hash) values (true, s, encode(sha256(convert_to(s || c, 'utf8')), 'hex'))
  on conflict (one) do update set salt = excluded.salt, hash = excluded.hash;
  return 'Codice squadra salvato. Database pronto.';
end $$;
revoke all on function public.set_team_code(text) from public, anon, authenticated;

-- Le richieste web portano sempre le intestazioni. Il canale in tempo reale no: li' il controllo non si puo' fare.
create or replace function public.team_ok() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare raw text := nullif(current_setting('request.headers', true), ''); k text;
begin
  if raw is null then return true; end if;
  k := trim(coalesce(raw::json ->> 'x-team-key', ''));
  return exists (select 1 from public.team_secret t where t.hash = encode(sha256(convert_to(t.salt || k, 'utf8')), 'hex'));
end $$;

drop policy if exists rooms_team on public.rooms;
create policy rooms_team on public.rooms for all to anon, authenticated using ((select public.team_ok())) with check ((select public.team_ok()));
drop policy if exists marks_team on public.marks;
create policy marks_team on public.marks for all to anon, authenticated using ((select public.team_ok())) with check ((select public.team_ok()));

create or replace function public.is_bad(t text) returns boolean
language plpgsql immutable as $$
declare n text; w text; sq text;
begin
  if t is null or t = '' then return false; end if;
  n := translate(lower(t), '0134578@$!|', 'oieastbasii');
  w := regexp_replace(n, '[^a-z]+', ' ', 'g');
  sq := regexp_replace(n, '[^a-z]', '', 'g');
  return w ~ '\y(?:nigg(?:er|a|ah|uh|az|as)s?|fag(?:s|got|gots|git|it|ot)?|dykes?|trann(?:y|ies)|shemales?|chinks?|gooks?|spic(?:s|k|ks)?|kikes?|coons?|wetbacks?|beaners?|pakis?|towelheads?|japs?|darkies?|retard(?:s|ed)?)\y'
      or sq ~ 'n+i+g{2,}(?:e+r+|a+h+|a+(?!r))|f+a+g{2,}o+t+';
end $$;

create or replace function public.reject_bad_marks() returns trigger
language plpgsql as $$
declare txt text;
begin
  select string_agg(x #>> '{}', ' ') into txt
  from jsonb_path_query(new.data::jsonb, '$.**') x
  where jsonb_typeof(x) = 'string';
  if public.is_bad(txt) then raise exception 'Text not allowed'; end if;
  return new;
end $$;
drop trigger if exists marks_bad on public.marks;
create trigger marks_bad before insert or update on public.marks
for each row execute function public.reject_bad_marks();

create or replace function public.reject_bad_room() returns trigger
language plpgsql as $$
begin
  if public.is_bad(new.code) then raise exception 'Room code not allowed'; end if;
  return new;
end $$;
drop trigger if exists rooms_bad on public.rooms;
create trigger rooms_bad before insert or update on public.rooms
for each row execute function public.reject_bad_room();



alter table public.rooms add column if not exists host_hash text;
alter table public.rooms add column if not exists locked boolean not null default false;

create or replace function public.is_host(r text) returns boolean
language plpgsql stable as $$
declare k text; h text;
begin
  select host_hash into h from public.rooms where code = r;
  if h is null then return false; end if;
  k := coalesce((nullif(current_setting('request.headers', true), '')::json) ->> 'x-host-key', '');
  return k <> '' and encode(sha256(convert_to(k, 'utf8')), 'hex') = h;
end $$;

create or replace function public.guard_marks() returns trigger
language plpgsql as $$
declare rc text; lk boolean;
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then rc := old.room; else rc := new.room; end if;
  select locked into lk from public.rooms where code = rc;
  if coalesce(lk, false) and not public.is_host(rc) then raise exception 'Room is locked'; end if;
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;
drop trigger if exists marks_guard on public.marks;
create trigger marks_guard before insert or update or delete on public.marks
  for each row execute function public.guard_marks();

create or replace function public.guard_marks_bulk() returns trigger
language plpgsql as $$
declare n int; rc text;
begin
  if current_user not in ('anon', 'authenticated') then return null; end if;
  select count(*) into n from old_rows;
  if n > 50 then
    for rc in select distinct room from old_rows loop
      if exists (select 1 from public.rooms where code = rc and host_hash is not null) and not public.is_host(rc) then
        raise exception 'Only the host can clear the room';
      end if;
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists marks_guard_bulk on public.marks;
create trigger marks_guard_bulk after delete on public.marks
  referencing old table as old_rows for each statement execute function public.guard_marks_bulk();

create or replace function public.guard_rooms() returns trigger
language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then
    if old.host_hash is not null and not public.is_host(old.code) then raise exception 'Only the host can delete the room'; end if;
    return old;
  end if;
  if new.host_hash is distinct from old.host_hash then raise exception 'Not allowed'; end if;
  if new.locked is distinct from old.locked and not public.is_host(old.code) then raise exception 'Only the host can lock the room'; end if;
  if old.host_hash is not null and not public.is_host(old.code) then
    if new.map_path is distinct from old.map_path then raise exception 'Only the host can change the map'; end if;
    if old.locked and (new.grid is distinct from old.grid or new.credit is distinct from old.credit) then raise exception 'Room is locked'; end if;
  end if;
  return new;
end $$;
drop trigger if exists rooms_guard on public.rooms;
create trigger rooms_guard before update or delete on public.rooms
  for each row execute function public.guard_rooms();


create or replace function public.is_editor(r text) returns boolean
language plpgsql stable as $$
declare k text; h text;
begin
  select editor_hash into h from public.rooms where code = r;
  if h is null then return false; end if;
  k := coalesce((nullif(current_setting('request.headers', true), '')::json) ->> 'x-editor-key', '');
  return k <> '' and encode(sha256(convert_to(k, 'utf8')), 'hex') = h;
end $$;

create or replace function public.guard_marks() returns trigger
language plpgsql as $$
declare rc text; lk boolean;
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then rc := old.room; else rc := new.room; end if;
  select locked into lk from public.rooms where code = rc;
  if coalesce(lk, false) and not public.is_host(rc) and not public.is_editor(rc) then raise exception 'Room is locked'; end if;
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;

create or replace function public.guard_rooms() returns trigger
language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then
    if old.host_hash is not null and not public.is_host(old.code) then raise exception 'Only the host can delete the room'; end if;
    return old;
  end if;
  if new.host_hash is distinct from old.host_hash then raise exception 'Not allowed'; end if;
  if new.locked is distinct from old.locked and not public.is_host(old.code) then raise exception 'Only the host can lock the room'; end if;
  if new.editor_hash is distinct from old.editor_hash and not public.is_host(old.code) then raise exception 'Only the host can change editors'; end if;
  if old.host_hash is not null and not public.is_host(old.code) then
    if new.map_path is distinct from old.map_path then raise exception 'Only the host can change the map'; end if;
    if old.locked and not public.is_editor(old.code) and (new.grid is distinct from old.grid or new.credit is distinct from old.credit) then raise exception 'Room is locked'; end if;
  end if;
  return new;
end $$;

create or replace function public.guard_images() returns trigger
language plpgsql as $$
declare rc text; hosted boolean; base int; nimg int; nmap int;
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then rc := old.room; else rc := new.room; end if;
  select host_hash is not null, case when map_path is null then 0 else 1 end into hosted, base from public.rooms where code = rc;
  if tg_op <> 'INSERT' and coalesce(old.data ->> 'k', '') = 'map' and coalesce(hosted, false) and not coalesce(public.is_host(rc), false) then
    raise exception 'Only the host can change maps';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'UPDATE' and coalesce(new.data ->> 'k', '') is distinct from coalesce(old.data ->> 'k', '') then
    raise exception 'Not allowed';
  end if;
  if tg_op = 'INSERT' and exists (select 1 from public.marks where id = new.id) then return new; end if;
  if tg_op = 'INSERT' and new.data ->> 'type' = 'img' then
    if new.data ->> 'k' = 'map' and coalesce(hosted, false) and not coalesce(public.is_host(rc), false) then
      raise exception 'Only the host can change maps';
    end if;
    select count(*), count(*) filter (where data ->> 'k' = 'map') into nimg, nmap
      from public.marks where room = rc and data ->> 'type' = 'img';
    if new.data ->> 'k' = 'map' and nmap + coalesce(base, 0) >= 10 then raise exception 'Map limit reached (10)'; end if;
    if nimg + coalesce(base, 0) >= 50 then raise exception 'Image limit reached (50)'; end if;
  end if;
  return new;
end $$;

drop trigger if exists marks_images on public.marks;
create trigger marks_images before insert or update or delete on public.marks
  for each row execute function public.guard_images();

create table if not exists public.room_limit_salt (
  salt text not null default gen_random_uuid()::text
);
insert into public.room_limit_salt select where not exists (select 1 from public.room_limit_salt);
alter table public.room_limit_salt enable row level security;

create table if not exists public.room_members (
  room text not null references public.rooms(code) on delete cascade,
  key_hash text not null,
  id uuid not null default gen_random_uuid() unique,
  name text not null default '',
  net_hash text,
  editor boolean not null default false,
  seen timestamptz not null default now(),
  primary key (room, key_hash)
);
alter table public.room_members enable row level security;
revoke all on public.room_members from anon, authenticated;

create table if not exists public.room_bans (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.rooms(code) on delete cascade,
  key_hash text not null,
  net_hash text,
  name text not null default '',
  created timestamptz not null default now()
);
create index if not exists room_bans_room_idx on public.room_bans (room);
create index if not exists room_bans_key_idx on public.room_bans (key_hash);
create index if not exists room_bans_net_idx on public.room_bans (net_hash);
alter table public.room_bans enable row level security;
revoke all on public.room_bans from anon, authenticated;

create or replace function public.member_hash() returns text
language plpgsql stable as $$
declare k text;
begin
  begin
    k := coalesce((nullif(current_setting('request.headers', true), '')::json) ->> 'x-member-key', '');
  exception when others then
    k := '';
  end;
  if k !~ '^[a-f0-9]{32}$' then return ''; end if;
  return encode(sha256(convert_to(k, 'utf8')), 'hex');
end $$;

create or replace function public.net_hash() returns text
language plpgsql stable security definer set search_path = public as $$
declare hdr json; ip text;
begin
  begin
    hdr := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    hdr := null;
  end;
  ip := trim(split_part(coalesce(hdr ->> 'x-forwarded-for', hdr ->> 'cf-connecting-ip', ''), ',', 1));
  if ip = '' then return ''; end if;
  return encode(sha256(convert_to(ip || (select salt from public.room_limit_salt limit 1), 'utf8')), 'hex');
end $$;

create or replace function public.my_banned_rooms() returns text[]
language plpgsql stable security definer set search_path = public as $$
declare mh text := public.member_hash(); nh text := public.net_hash();
begin
  if mh = '' and nh = '' then return '{}'; end if;
  return coalesce(array(
    select distinct b.room from public.room_bans b
    where ((mh <> '' and b.key_hash = mh) or (nh <> '' and b.net_hash = nh))
      and not public.is_host(b.room)
  ), '{}');
end $$;

create or replace function public.is_banned(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select r = any (public.my_banned_rooms());
$$;

create or replace function public.is_editor(r text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare mh text := public.member_hash();
begin
  return mh <> '' and exists (select 1 from public.room_members m where m.room = r and m.key_hash = mh and m.editor);
end $$;

update public.rooms set editor_hash = null where editor_hash is not null;

create or replace function public.guard_marks() returns trigger
language plpgsql as $$
declare rc text; lk boolean;
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then rc := old.room; else rc := new.room; end if;
  if public.is_banned(rc) then raise exception 'You were removed from this room'; end if;
  select locked into lk from public.rooms where code = rc;
  if coalesce(lk, false) and not public.is_host(rc) and not public.is_editor(rc) then raise exception 'Room is locked'; end if;
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;

drop policy if exists marks_not_banned on public.marks;
create policy marks_not_banned on public.marks as restrictive for all to anon, authenticated
  using (not (room = any ((select public.my_banned_rooms())::text[])))
  with check (not (room = any ((select public.my_banned_rooms())::text[])));

drop policy if exists rooms_not_banned on public.rooms;
create policy rooms_not_banned on public.rooms as restrictive for all to anon, authenticated
  using (not (code = any ((select public.my_banned_rooms())::text[])))
  with check (not (code = any ((select public.my_banned_rooms())::text[])));

create or replace function public.room_join(r text, n text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare mh text := public.member_hash(); nh text := public.net_hash(); nm text; mr public.room_members;
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if mh = '' then raise exception 'Update ROGER-TAK to join rooms'; end if;
  if not exists (select 1 from public.rooms where code = r) then raise exception 'Room not found'; end if;
  if public.is_banned(r) then raise exception 'You were removed from this room'; end if;
  nm := left(trim(coalesce(n, '')), 16);
  if nm = '' or public.is_bad(nm) then nm := 'Player'; end if;
  if not exists (select 1 from public.room_members where room = r and key_hash = mh)
     and (select count(*) from public.room_members where room = r) >= 300 then
    delete from public.room_members where room = r and key_hash = (
      select key_hash from public.room_members where room = r and not editor order by seen limit 1);
  end if;
  insert into public.room_members as m (room, key_hash, name, net_hash)
  values (r, mh, nm, nullif(nh, ''))
  on conflict (room, key_hash) do update
    set name = excluded.name, net_hash = coalesce(excluded.net_hash, m.net_hash), seen = now()
  returning * into mr;
  return json_build_object('id', mr.id, 'editor', mr.editor);
end $$;

create or replace function public.room_people(r text) returns json
language plpgsql stable security definer set search_path = public as $$
declare mh text := public.member_hash();
begin
  if not public.is_host(r) then raise exception 'Only the host can do that'; end if;
  return json_build_object(
    'members', coalesce((
      select json_agg(json_build_object('id', id, 'name', name, 'editor', editor, 'me', key_hash = mh) order by seen desc)
      from public.room_members where room = r and seen > now() - interval '1 day'), '[]'::json),
    'bans', coalesce((
      select json_agg(json_build_object('id', id, 'name', name) order by created desc)
      from public.room_bans where room = r), '[]'::json));
end $$;

create or replace function public.room_set(r text, target uuid, act text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.room_members;
begin
  if not public.is_host(r) then raise exception 'Only the host can do that'; end if;
  if act = 'unban' then
    delete from public.room_bans where room = r and id = target;
    return;
  end if;
  select * into m from public.room_members where room = r and id = target;
  if not found then raise exception 'Player not found'; end if;
  if m.key_hash = public.member_hash() then raise exception 'You cannot change yourself'; end if;
  if act = 'editor' then
    update public.room_members set editor = true where room = r and id = target;
  elsif act = 'viewer' then
    update public.room_members set editor = false where room = r and id = target;
  elsif act = 'kick' then
    insert into public.room_bans (room, key_hash, net_hash, name) values (r, m.key_hash, m.net_hash, m.name);
    delete from public.room_members where room = r and id = target;
  else
    raise exception 'Unknown action';
  end if;
end $$;

revoke execute on function public.member_hash() from public, anon, authenticated;
revoke execute on function public.net_hash() from public, anon, authenticated;
grant execute on function public.my_banned_rooms() to anon, authenticated;
grant execute on function public.is_banned(text) to anon, authenticated;
grant execute on function public.is_editor(text) to anon, authenticated;
grant execute on function public.room_join(text, text) to anon, authenticated;
grant execute on function public.room_people(text) to anon, authenticated;
grant execute on function public.room_set(text, uuid, text) to anon, authenticated;

-- immagini delle mappe
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maps', 'maps', true, 12582912, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_upload(n text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if n !~ '^[a-z0-9-]{1,24}/[0-9]{1,16}\.(png|jpg|webp|gif)$' then return false; end if;
  if not exists (select 1 from public.rooms where code = split_part(n, '/', 1)) then return false; end if;
  return (select count(*) from storage.objects where bucket_id = 'maps' and name like split_part(n, '/', 1) || '/%') < 100;
end $$;
drop policy if exists maps_upload on storage.objects;
create policy maps_upload on storage.objects for insert to anon, authenticated with check (bucket_id = 'maps' and public.can_upload(name));

-- permessi espliciti: nei progetti nuovi Supabase non li da' da solo
grant usage on schema public to anon, authenticated;
revoke all on public.rooms, public.marks from anon, authenticated;
grant select, insert, update, delete on public.rooms, public.marks to anon, authenticated;
revoke all on public.room_limit_salt from public, anon, authenticated;
grant execute on function public.team_ok(), public.is_host(text), public.is_editor(text), public.is_banned(text), public.my_banned_rooms(),
  public.is_bad(text), public.can_upload(text), public.room_join(text, text), public.room_people(text), public.room_set(text, uuid, text) to anon, authenticated;

-- tempo reale
do $$
declare t text;
begin
  foreach t in array array['rooms', 'marks'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- >>> CAMBIA QUESTA RIGA: il codice che darai solo alla tua squadra <<<
-- >>> EN: CHANGE THIS LINE: the code you will give only to your team <<<
select public.set_team_code('SCRIVI-QUI-IL-CODICE');
