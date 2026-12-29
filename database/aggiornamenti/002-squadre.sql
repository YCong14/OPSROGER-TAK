-- ROGER-TAK, aggiornamento 2: squadre.
-- Incolla tutto nel SQL Editor di Supabase e premi Run. Non c'e' niente da modificare.
-- Si puo' rieseguire: stanze, segni e squadre gia' assegnate restano come sono.
-- EN: update 2: squads. Paste everything into the Supabase SQL Editor and press Run. Nothing to edit. Safe to run again.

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

notify pgrst, 'reload schema';
select 'Squadre pronte.' as risultato;
