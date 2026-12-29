-- ROGER-TAK, aggiornamento 3: piani.
-- Incolla tutto nel SQL Editor di Supabase e premi Run. Non c'e' niente da modificare.
-- Si puo' rieseguire. I segni gia' presenti finiscono nel "Piano A".
-- EN: update 3: plans. Paste everything into the Supabase SQL Editor and press Run. Nothing to edit. Safe to run again.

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

notify pgrst, 'reload schema';
select 'Piani pronti.' as risultato;
