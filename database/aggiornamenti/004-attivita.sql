-- OPSROGER-TAK, aggiornamento 4: chi ha fatto cosa, e copia di una stanza.
-- Incolla tutto nel SQL Editor di Supabase e premi Run. Non c'e' niente da modificare.
-- Si puo' rieseguire. Il registro parte da adesso: dei segni gia' presenti non si conosce l'autore.
-- EN: update 4: who did what, and room copies. Paste everything into the Supabase SQL Editor and press Run. Nothing to edit. Safe to run again.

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

notify pgrst, 'reload schema';
select 'Registro attivita'' pronto.' as risultato;
