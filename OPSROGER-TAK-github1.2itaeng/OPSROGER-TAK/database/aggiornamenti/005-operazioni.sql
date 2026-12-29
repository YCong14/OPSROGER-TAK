-- OPSROGER-TAK, aggiornamento 5: operazioni (titolo, briefing, obiettivi, stato) e archivio.
-- Incolla tutto nel SQL Editor di Supabase e premi Run. Non c'e' niente da modificare.
-- Si puo' rieseguire. Le stanze gia' presenti restano come sono: diventano operazioni quando ricevono un titolo.
-- EN: update 5: operations (title, briefing, objectives, status) and archive. Paste everything into the Supabase SQL Editor and press Run. Nothing to edit. Safe to run again.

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
select 'Operazioni pronte.' as risultato;
