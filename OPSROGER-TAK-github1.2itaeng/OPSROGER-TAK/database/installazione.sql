-- OPSROGER-TAK: prepara tutto il database in una volta sola.
-- 1) Nella riga qui sotto scrivi il codice della tua squadra al posto di SCRIVI-QUI-IL-CODICE.
--    Almeno 8 caratteri. Lascia gli apici ' prima e dopo.
-- 2) Incolla tutto nel SQL Editor di Supabase e premi Run.
-- Si puo' rieseguire senza perdere le stanze.
--
-- EN: sets up the whole database in one go.
-- 1) In the line below, replace SCRIVI-QUI-IL-CODICE with your team code.
--    At least 8 characters. Keep the quotes ' around it.
-- 2) Paste everything into the Supabase SQL Editor and press Run.
-- You can run it again without losing any rooms.

select set_config('opsroger.codice', 'SCRIVI-QUI-IL-CODICE', false);

-- Da qui in giu' non toccare niente.
-- EN: do not change anything below this line.
-- Parti derivate da RO-TAK, Copyright (c) 2026 rice-evans, licenza MIT.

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
  if c = 'SCRIVI-QUI-IL-CODICE' then raise exception 'Scrivi il codice della tua squadra nella riga in alto dello script'; end if;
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


-- ===== squadre =====

create table if not exists public.squads (
  room text not null references public.rooms(code) on delete cascade,
  id text not null check (id ~ '^[a-z]{1,12}$'),
  name text not null check (length(name) between 1 and 24),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  pos int not null default 0,
  primary key (room, id)
);
alter table public.squads enable row level security;
revoke all on public.squads from public, anon, authenticated;

alter table public.room_members add column if not exists squad text;
alter table public.room_members add column if not exists leader boolean not null default false;

-- le cinque squadre, create in ogni stanza
create or replace function public.seed_squads() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.squads (room, id, name, color, pos) values
    (new.code, 'alfa', 'Squadra Alfa', '#ef4444', 1),
    (new.code, 'beta', 'Squadra Beta', '#ff7a1a', 2),
    (new.code, 'gamma', 'Squadra Gamma', '#3b82f6', 3),
    (new.code, 'delta', 'Squadra Delta', '#22c55e', 4),
    (new.code, 'epsilon', 'Squadra Epsilon', '#facc15', 5)
  on conflict do nothing;
  return null;
end $$;
drop trigger if exists rooms_squads on public.rooms;
create trigger rooms_squads after insert on public.rooms for each row execute function public.seed_squads();

insert into public.squads (room, id, name, color, pos)
select r.code, d.id, d.name, d.color, d.pos from public.rooms r cross join (values
  ('alfa', 'Squadra Alfa', '#ef4444', 1), ('beta', 'Squadra Beta', '#ff7a1a', 2), ('gamma', 'Squadra Gamma', '#3b82f6', 3),
  ('delta', 'Squadra Delta', '#22c55e', 4), ('epsilon', 'Squadra Epsilon', '#facc15', 5)) as d(id, name, color, pos)
on conflict do nothing;

create or replace function public.my_squad(r text) returns text
language sql stable security definer set search_path = public as $$
  select m.squad from public.room_members m where m.room = r and m.key_hash = public.member_hash() and public.member_hash() <> '';
$$;

create or replace function public.squad_state(r text) returns json
language plpgsql stable security definer set search_path = public as $$
declare mh text := public.member_hash();
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if public.is_banned(r) then raise exception 'You were removed from this room'; end if;
  if mh = '' or not exists (select 1 from public.room_members where room = r and key_hash = mh) then raise exception 'Player not found'; end if;
  return json_build_object(
    'me', (select json_build_object('id', id, 'squad', squad, 'leader', leader) from public.room_members where room = r and key_hash = mh),
    'squads', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'color', color) order by pos, id) from public.squads where room = r), '[]'::json),
    'people', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'squad', squad, 'leader', leader, 'editor', editor) order by name)
      from public.room_members where room = r and seen > now() - interval '1 day'), '[]'::json));
end $$;

-- Sposta una persona. target vuoto = me stesso; s vuoto = nessuna squadra.
-- Ognuno sposta se stesso; host ed editor chiunque; il caposquadra toglie dalla sua squadra o prende chi non ne ha.
create or replace function public.squad_move(r text, target uuid, s text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare mh text := public.member_hash(); me public.room_members; m public.room_members; dest text := nullif(s, '');
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if public.is_banned(r) then raise exception 'You were removed from this room'; end if;
  select * into me from public.room_members where room = r and key_hash = mh and mh <> '';
  if not found then raise exception 'Player not found'; end if;
  if target is null then m := me; else
    select * into m from public.room_members where room = r and id = target;
    if not found then raise exception 'Player not found'; end if;
  end if;
  if dest is not null and not exists (select 1 from public.squads where room = r and id = dest) then raise exception 'Squad not found'; end if;
  if m.id <> me.id and not public.is_host(r) and not public.is_editor(r) and not coalesce(
       me.leader and me.squad is not null and ((m.squad = me.squad and dest is null) or (m.squad is null and dest = me.squad)), false) then
    raise exception 'You cannot move that player';
  end if;
  if m.squad is distinct from dest then
    update public.room_members set squad = dest, leader = false where room = r and id = m.id;
  end if;
end $$;

-- Un solo caposquadra per squadra, scelto da host o editor.
create or replace function public.squad_lead(r text, target uuid, yes boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.room_members;
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if not public.is_host(r) and not public.is_editor(r) then raise exception 'Only the host can do that'; end if;
  select * into m from public.room_members where room = r and id = target;
  if not found or m.squad is null then raise exception 'Player not found'; end if;
  if yes then update public.room_members set leader = false where room = r and squad = m.squad and leader; end if;
  update public.room_members set leader = coalesce(yes, false) where room = r and id = target;
end $$;

create or replace function public.squad_edit(r text, s text, n text, c text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare nm text := left(trim(coalesce(n, '')), 24);
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if not public.is_host(r) then raise exception 'Only the host can do that'; end if;
  if nm = '' or public.is_bad(nm) then raise exception 'That name is not allowed'; end if;
  update public.squads set name = nm, color = lower(c) where room = r and id = s;
end $$;

-- I segni di una squadra li cambia solo quella squadra (oltre a host ed editor). I segni comuni restano di tutti.
create or replace function public.guard_squad_marks() returns trigger
language plpgsql as $$
declare rc text; mine text; was text; will text;
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then rc := new.room; else rc := old.room; was := nullif(old.data ->> 'sq', ''); end if;
    if tg_op <> 'DELETE' then will := nullif(new.data ->> 'sq', ''); end if;
    if (was is not null or will is not null) and not public.is_host(rc) and not public.is_editor(rc) then
      mine := public.my_squad(rc);
      if (was is not null and was is distinct from mine) or (will is not null and will is distinct from mine) then
        raise exception 'That mark belongs to another squad';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;
drop trigger if exists marks_squad on public.marks;
create trigger marks_squad before insert or update or delete on public.marks for each row execute function public.guard_squad_marks();

revoke execute on function public.seed_squads(), public.my_squad(text), public.squad_state(text), public.squad_move(text, uuid, text), public.squad_lead(text, uuid, boolean), public.squad_edit(text, text, text, text) from public, anon, authenticated;
grant execute on function public.my_squad(text), public.squad_state(text), public.squad_move(text, uuid, text), public.squad_lead(text, uuid, boolean), public.squad_edit(text, text, text, text) to anon, authenticated;


-- ===== piani =====

alter table public.rooms add column if not exists plans jsonb not null default '[{"id":"a","name":"Piano A"}]'::jsonb;
alter table public.rooms add column if not exists plan text not null default 'a';

-- Crea, rinomina e mostra a tutti: solo host ed editor.
create or replace function public.plan_set(r text, l jsonb, p text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare e jsonb; res jsonb := '[]'; ids text[] := '{}'; nm text; k text;
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if not public.is_host(r) and not public.is_editor(r) then raise exception 'Only host and editors can change plans'; end if;
  if jsonb_typeof(l) <> 'array' or jsonb_array_length(l) not between 1 and 8 then raise exception 'Plan limit reached (8)'; end if;
  for e in select * from jsonb_array_elements(l) loop
    k := e ->> 'id'; nm := left(trim(coalesce(e ->> 'name', '')), 24);
    if k is null or k !~ '^[a-z0-9]{1,8}$' or k = any (ids) then raise exception 'Not allowed'; end if;
    if nm = '' or public.is_bad(nm) then raise exception 'That name is not allowed'; end if;
    ids := ids || k; res := res || jsonb_build_array(jsonb_build_object('id', k, 'name', nm));
  end loop;
  -- da qui non si perdono piani: per eliminarne uno c'e' plan_del
  if exists (select 1 from public.rooms x, jsonb_array_elements(x.plans) q where x.code = r and not ((q ->> 'id') = any (ids))) then raise exception 'Plans changed, try again'; end if;
  update public.rooms set plans = res, plan = case when p = any (ids) then p else plan end where code = r;
end $$;

create or replace function public.plan_del(r text, p text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare l jsonb; first text; rest jsonb;
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if not public.is_host(r) and not public.is_editor(r) then raise exception 'Only host and editors can change plans'; end if;
  select plans, plans -> 0 ->> 'id' into l, first from public.rooms where code = r for update;
  if l is null or jsonb_array_length(l) < 2 then raise exception 'At least one plan must stay'; end if;
  select jsonb_agg(q) into rest from jsonb_array_elements(l) q where q ->> 'id' <> p;
  if jsonb_array_length(rest) = jsonb_array_length(l) then return; end if;
  -- i segni senza piano valgono come primo piano
  delete from public.marks m where m.room = r and coalesce(m.data ->> 'k', '') <> 'map' and coalesce(m.data ->> 'type', '') <> 'timer'
    and (m.data ->> 'pl' = p or (first = p and (m.data ->> 'pl' is null or not exists (select 1 from jsonb_array_elements(l) q where q ->> 'id' = m.data ->> 'pl'))));
  update public.rooms set plans = rest, plan = case when plan = p then rest -> 0 ->> 'id' else plan end where code = r;
end $$;

-- le due colonne si cambiano solo passando dalle funzioni qui sopra
create or replace function public.guard_plans() returns trigger
language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') and (new.plans is distinct from old.plans or new.plan is distinct from old.plan) then
    raise exception 'Only host and editors can change plans';
  end if;
  return new;
end $$;
drop trigger if exists rooms_plans on public.rooms;
create trigger rooms_plans before update on public.rooms for each row execute function public.guard_plans();

revoke execute on function public.plan_set(text, jsonb, text), public.plan_del(text, text) from public, anon, authenticated;
grant execute on function public.plan_set(text, jsonb, text), public.plan_del(text, text) to anon, authenticated;


-- ===== attivita' e copia =====

alter table public.marks add column if not exists by_name text;
alter table public.marks add column if not exists ed_name text;
alter table public.marks add column if not exists ed_at timestamptz;

create table if not exists public.marks_log (
  id bigint generated always as identity primary key,
  room text not null references public.rooms(code) on delete cascade,
  mark uuid not null,
  who uuid not null,
  name text not null,
  squad text,
  act text not null check (act in ('add', 'upd', 'del')),
  what jsonb not null,
  old jsonb,
  at timestamptz not null default now()
);
create index if not exists marks_log_room_idx on public.marks_log (room, id desc);
create index if not exists marks_log_mark_idx on public.marks_log (room, mark, id desc);
alter table public.marks_log enable row level security;
revoke all on public.marks_log from public, anon, authenticated;

-- Il nome lo scrive il database, dal registro delle persone della stanza: l'app non puo' inventarlo.
create or replace function public.sign_marks() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.room_members; mh text := public.member_hash();
begin
  select * into m from public.room_members where room = new.room and key_hash = mh and mh <> '';
  if tg_op = 'INSERT' then
    if m.id is not null then new.by_name := m.name; elsif coalesce(current_setting('opsroger.copia', true), '') <> 'si' then new.by_name := null; end if;
    new.ed_name := null; new.ed_at := null;
  else
    new.by_name := old.by_name; new.created_at := old.created_at;
    if new.data is distinct from old.data and m.id is not null then new.ed_name := m.name; new.ed_at := now(); else new.ed_name := old.ed_name; new.ed_at := old.ed_at; end if;
  end if;
  return new;
end $$;
drop trigger if exists marks_sign on public.marks;
create trigger marks_sign before insert or update on public.marks for each row execute function public.sign_marks();

create or replace function public.log_marks() returns trigger
language plpgsql security definer set search_path = public as $$
declare rc text; d jsonb; mk uuid; m public.room_members; a text; l public.marks_log; mh text := public.member_hash(); n bigint;
begin
  if tg_op = 'DELETE' then rc := old.room; d := old.data; mk := old.id; a := 'del';
  else rc := new.room; d := new.data; mk := new.id; a := case when tg_op = 'INSERT' then 'add' else 'upd' end; end if;
  if mh = '' or d ->> 'type' = 'alt' then return null; end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data then return null; end if;
  if not exists (select 1 from public.rooms where code = rc) then return null; end if; -- stanza eliminata
  select * into m from public.room_members where room = rc and key_hash = mh;
  if m.id is null then return null; end if;
  if a = 'upd' then -- piu' ritocchi di fila della stessa persona contano una volta
    select * into l from public.marks_log where room = rc and mark = mk order by id desc limit 1;
    if l.id is not null and l.who = m.id and l.act in ('add', 'upd') and l.at > now() - interval '3 minutes' then
      update public.marks_log set at = case when act = 'upd' then now() else at end, what = public.mark_what(d) where id = l.id;
      return null;
    end if;
  end if;
  insert into public.marks_log (room, mark, who, name, squad, act, what, old)
  values (rc, mk, m.id, m.name, m.squad, a, public.mark_what(d), case when a = 'del' and pg_column_size(d) < 60000 then d end) returning id into n;
  if n % 40 = 0 then
    delete from public.marks_log where room = rc and id < (select min(id) from (select id from public.marks_log where room = rc order by id desc limit 600) q);
  end if;
  return null;
end $$;

create or replace function public.mark_what(d jsonb) returns jsonb
language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('type', d ->> 'type', 'k', d ->> 'k', 'sidc', left(d ->> 'sidc', 20), 'sq', d ->> 'sq',
    'n', left(d ->> 'n', 24), 'text', left(coalesce(d ->> 'text', d ->> 't'), 30)));
$$;
drop trigger if exists marks_log_it on public.marks;
create trigger marks_log_it after insert or update or delete on public.marks for each row execute function public.log_marks();

create or replace function public.log_in(r text) returns void
language plpgsql stable security definer set search_path = public as $$
declare mh text := public.member_hash();
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  if public.is_banned(r) then raise exception 'You were removed from this room'; end if;
  if mh = '' or not exists (select 1 from public.room_members where room = r and key_hash = mh) then raise exception 'Player not found'; end if;
end $$;

create or replace function public.log_list(r text) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.log_in(r);
  return coalesce((select json_agg(json_build_object('id', id, 'mark', mark, 'who', who, 'name', name, 'squad', squad, 'act', act, 'what', what, 'back', old is not null, 'ago', extract(epoch from now() - at)::int) order by at desc, id desc)
    from (select * from public.marks_log where room = r order by at desc, id desc limit 300) q), '[]'::json);
end $$;

-- Contenuto dei segni cancellati, per rimetterli. Li rimette l'app, con le regole di sempre.
create or replace function public.log_old(r text, l jsonb) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.log_in(r);
  return coalesce((select json_agg(json_build_object('id', mark, 'data', old)) from public.marks_log
    where room = r and act = 'del' and old is not null and id in (select value::bigint from jsonb_array_elements_text(l) limit 300)), '[]'::json);
end $$;

create or replace function public.mark_who(r text, m uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.log_in(r);
  return (select json_build_object('by', by_name, 'byAgo', extract(epoch from now() - created_at)::int, 'ed', ed_name, 'edAgo', extract(epoch from now() - ed_at)::int) from public.marks where room = r and id = m);
end $$;

-- Copia mappa, griglia, piani, squadre e segni in una stanza nuova. Chi copia ne diventa host.
create or replace function public.room_copy(r text, dest text, host text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.log_in(r);
  if dest !~ '^[a-z0-9]([a-z0-9-]{0,22}[a-z0-9])?$' or public.is_bad(dest) then raise exception 'That name or room code is not allowed'; end if;
  if host !~ '^[a-f0-9]{64}$' then raise exception 'Not allowed'; end if;
  insert into public.rooms (code, host_hash, map_path, credit, grid, plans, plan) select dest, host, map_path, credit, grid, plans, plan from public.rooms where code = r on conflict (code) do nothing;
  if not found then raise exception 'That room already exists'; end if;
  update public.squads d set name = s.name, color = s.color from public.squads s where d.room = dest and s.room = r and s.id = d.id;
  perform set_config('opsroger.copia', 'si', true);
  with ids as materialized (select id, gen_random_uuid() as nid, data, by_name, row_number() over (order by created_at, id) as pos from public.marks where room = r)
  insert into public.marks (id, room, by_name, created_at, data)
  select i.nid, dest, i.by_name, now() + i.pos * interval '1 microsecond', i.data
    || case when a.nid is null then '{}'::jsonb else jsonb_build_object('ca', a.nid) end
    || case when b.nid is null then '{}'::jsonb else jsonb_build_object('cb', b.nid) end
  from ids i left join ids a on a.id::text = i.data ->> 'ca' left join ids b on b.id::text = i.data ->> 'cb' order by i.pos;
  perform set_config('opsroger.copia', '', true);
end $$;

revoke execute on function public.sign_marks(), public.log_marks(), public.mark_what(jsonb), public.log_in(text), public.log_list(text), public.log_old(text, jsonb), public.mark_who(text, uuid), public.room_copy(text, text, text) from public, anon, authenticated;
grant execute on function public.log_list(text), public.log_old(text, jsonb), public.mark_who(text, uuid), public.room_copy(text, text, text) to anon, authenticated;


-- ===== operazioni =====

alter table public.rooms add column if not exists op jsonb not null default '{}'::jsonb;

-- Le informazioni dell'operazione passano solo dalle funzioni qui sotto. Conclusa = nessuno cambia la mappa.
create or replace function public.guard_op() returns trigger
language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then new.op := '{}'::jsonb; return new; end if;
  if new.op is distinct from old.op then raise exception 'Not allowed'; end if;
  if old.op ->> 'st' = 'done' and (new.map_path is distinct from old.map_path or new.grid is distinct from old.grid or new.credit is distinct from old.credit) then raise exception 'Operation closed'; end if;
  return new;
end $$;
drop trigger if exists rooms_op on public.rooms;
create trigger rooms_op before insert or update on public.rooms for each row execute function public.guard_op();

create or replace function public.guard_op_marks() returns trigger
language plpgsql as $$
declare rc text;
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then rc := old.room; else rc := new.room; end if;
    if exists (select 1 from public.rooms where code = rc and op ->> 'st' = 'done') then raise exception 'Operation closed'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;
drop trigger if exists marks_op on public.marks;
create trigger marks_op before insert or update or delete on public.marks for each row execute function public.guard_op_marks();

-- Titolo, briefing, data e stato: host ed editor.
create or replace function public.op_set(r text, p jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o jsonb; t text; b text; w text; s text;
begin
  perform public.log_in(r);
  if not public.is_host(r) and not public.is_editor(r) then raise exception 'Only host and editors can change the operation'; end if;
  select op into o from public.rooms where code = r for update;
  if p ? 'st' then
    s := p ->> 'st'; if s is null or s not in ('prep', 'live', 'done') then raise exception 'Not allowed'; end if;
    o := o || jsonb_build_object('st', s);
    if s = 'done' then o := o || jsonb_build_object('end', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')); else o := o - 'end'; end if;
  elsif o ->> 'st' = 'done' then raise exception 'Operation closed'; end if;
  if p ? 't' then t := left(trim(coalesce(p ->> 't', '')), 48); if public.is_bad(t) then raise exception 'That text is not allowed'; end if; o := o || jsonb_build_object('t', t); end if;
  if p ? 'b' then b := left(coalesce(p ->> 'b', ''), 4000); if public.is_bad(b) then raise exception 'That text is not allowed'; end if; o := o || jsonb_build_object('b', b); end if;
  if p ? 'w' then w := coalesce(p ->> 'w', ''); if w <> '' and w !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$' then raise exception 'Not allowed'; end if; o := o || jsonb_build_object('w', w); end if;
  update public.rooms set op = o, last_active = now() where code = r;
end $$;

-- Obiettivi. Li scrivono host ed editor; li spunta anche chi e' nella squadra incaricata (o chiunque, se sono di tutti).
create or replace function public.op_goal(r text, act text, g jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o jsonb; l jsonb; x jsonb; i int; k text := g ->> 'id'; t text; sq text; pt text; mine text; big boolean; me text;
begin
  perform public.log_in(r);
  if k is null or k !~ '^[a-z0-9]{4,12}$' then raise exception 'Not allowed'; end if;
  big := public.is_host(r) or public.is_editor(r);
  select op into o from public.rooms where code = r for update;
  if o ->> 'st' = 'done' then raise exception 'Operation closed'; end if;
  l := coalesce(o -> 'g', '[]'::jsonb);
  select q.v, q.n - 1 into x, i from jsonb_array_elements(l) with ordinality q(v, n) where q.v ->> 'id' = k;
  if act = 'tick' then
    if x is null then raise exception 'Goal not found'; end if;
    mine := public.my_squad(r);
    if not big and coalesce(x ->> 'sq', '') <> '' and x ->> 'sq' is distinct from mine then raise exception 'That goal belongs to another squad'; end if;
    if coalesce((g ->> 'done')::boolean, false) then
      select name into me from public.room_members where room = r and key_hash = public.member_hash();
      x := x || jsonb_build_object('done', true, 'by', me);
    else x := x - 'done' - 'by'; end if;
    l := jsonb_set(l, array[i::text], x);
  else
    if not big then raise exception 'Only host and editors can change the operation'; end if;
    if act = 'del' then
      if x is not null then l := l - i; end if;
    elsif act = 'put' then
      t := left(trim(coalesce(g ->> 't', '')), 120); sq := coalesce(g ->> 'sq', ''); pt := coalesce(g ->> 'pt', '');
      if t = '' or public.is_bad(t) then raise exception 'That text is not allowed'; end if;
      if sq <> '' and not exists (select 1 from public.squads where room = r and id = sq) then raise exception 'Squad not found'; end if;
      if pt !~ '^([0-9a-f-]{36})?$' then raise exception 'Not allowed'; end if;
      if x is null then
        if jsonb_array_length(l) >= 40 then raise exception 'Goal limit reached (40)'; end if;
        l := l || jsonb_build_array(jsonb_build_object('id', k, 't', t, 'sq', sq, 'pt', pt));
      else l := jsonb_set(l, array[i::text], x || jsonb_build_object('t', t, 'sq', sq, 'pt', pt)); end if;
    else raise exception 'Not allowed'; end if;
  end if;
  update public.rooms set op = o || jsonb_build_object('g', l), last_active = now() where code = r;
end $$;

-- Archivio: tutte le operazioni con un titolo.
create or replace function public.op_list() returns json
language plpgsql stable security definer set search_path = public as $$
declare no text[];
begin
  if not public.team_ok() then raise exception 'Wrong team code'; end if;
  no := public.my_banned_rooms();
  return coalesce((select json_agg(json_build_object('code', code, 't', op ->> 't', 'st', coalesce(op ->> 'st', 'prep'), 'w', op ->> 'w', 'end', op ->> 'end', 'n', n, 'ok', ok, 'ago', extract(epoch from now() - last_active)::int) order by last_active desc)
    from (select q.*, (select count(*) from jsonb_array_elements(coalesce(op -> 'g', '[]'::jsonb))) as n, (select count(*) from jsonb_array_elements(coalesce(op -> 'g', '[]'::jsonb)) e where e ? 'done') as ok
      from public.rooms q where coalesce(op ->> 't', '') <> '' and not (code = any (no)) order by last_active desc limit 200) z), '[]'::json);
end $$;

create or replace function public.op_drop(r text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.log_in(r);
  if not public.is_host(r) then raise exception 'Only the host can delete the room'; end if;
  delete from public.rooms where code = r;
end $$;

-- Copia di una stanza: ora porta anche l'operazione. Se era conclusa riparte da "in preparazione", senza spunte.
create or replace function public.room_copy(r text, dest text, host text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare mp jsonb; o jsonb; fresh boolean;
begin
  perform public.log_in(r);
  if dest !~ '^[a-z0-9]([a-z0-9-]{0,22}[a-z0-9])?$' or public.is_bad(dest) then raise exception 'That name or room code is not allowed'; end if;
  if host !~ '^[a-f0-9]{64}$' then raise exception 'Not allowed'; end if;
  select coalesce(jsonb_object_agg(id, gen_random_uuid()), '{}'::jsonb) into mp from public.marks where room = r;
  select op into o from public.rooms where code = r;
  fresh := o ->> 'st' = 'done';
  if fresh then o := (o - 'end' - 'w') || '{"st":"prep"}'::jsonb; end if;
  if o ? 'g' then
    o := o || jsonb_build_object('g', coalesce((select jsonb_agg((case when fresh then e - 'done' - 'by' else e end) || jsonb_build_object('pt', coalesce(mp ->> (e ->> 'pt'), '')) order by n) from jsonb_array_elements(o -> 'g') with ordinality q(e, n)), '[]'::jsonb));
  end if;
  insert into public.rooms (code, host_hash, map_path, credit, grid, plans, plan, op) select dest, host, map_path, credit, grid, plans, plan, o from public.rooms where code = r on conflict (code) do nothing;
  if not found then raise exception 'That room already exists'; end if;
  update public.squads d set name = s.name, color = s.color from public.squads s where d.room = dest and s.room = r and s.id = d.id;
  perform set_config('opsroger.copia', 'si', true);
  insert into public.marks (id, room, by_name, created_at, data)
  select (mp ->> id::text)::uuid, dest, by_name, now() + row_number() over (order by created_at, id) * interval '1 microsecond',
    data || case when mp ? coalesce(data ->> 'ca', '') then jsonb_build_object('ca', mp ->> (data ->> 'ca')) else '{}'::jsonb end
         || case when mp ? coalesce(data ->> 'cb', '') then jsonb_build_object('cb', mp ->> (data ->> 'cb')) else '{}'::jsonb end
  from public.marks where room = r;
  perform set_config('opsroger.copia', '', true);
end $$;

revoke execute on function public.op_set(text, jsonb), public.op_goal(text, text, jsonb), public.op_list(), public.op_drop(text), public.room_copy(text, text, text) from public, anon, authenticated;
grant execute on function public.op_set(text, jsonb), public.op_goal(text, text, jsonb), public.op_list(), public.op_drop(text), public.room_copy(text, text, text) to anon, authenticated;


notify pgrst, 'reload schema';
select public.set_team_code(current_setting('opsroger.codice')) as risultato;
