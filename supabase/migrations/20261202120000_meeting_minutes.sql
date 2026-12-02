-- Atas de reunião (RF-37 a RF-41). Uma ata por evento.
-- RN-12: quem vê o evento vê e edita a ata. Reaproveita private.can_view_event.

create table public.meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events (id) on delete cascade,
  summary text check (char_length(summary) <= 20000),
  decisions text check (char_length(decisions) <= 20000),
  action_items text check (char_length(action_items) <= 20000),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Itens da pauta, com "discutido" e anotações (RF-38).
create table public.minute_agenda_items (
  id uuid primary key default gen_random_uuid(),
  minutes_id uuid not null references public.meeting_minutes (id) on delete cascade,
  position integer not null default 0,
  title text not null check (char_length(trim(title)) between 1 and 300),
  discussed boolean not null default false,
  notes text check (char_length(notes) <= 5000)
);

create index minute_agenda_items_minutes_idx on public.minute_agenda_items (minutes_id, position);

-- ---------------------------------------------------------------------------
-- Auxiliar e triggers
-- ---------------------------------------------------------------------------

-- Pode mexer na ata: pode ver o evento dela.
create function private.can_access_minutes(p_minutes_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.meeting_minutes m
    where m.id = p_minutes_id and private.can_view_event(m.event_id)
  );
$$;

revoke all on function private.can_access_minutes(uuid) from public, anon;
grant execute on function private.can_access_minutes(uuid) to authenticated;

-- Evento e autor não mudam; guarda quem editou por último.
create function private.minutes_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.event_id := old.event_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create trigger minutes_before_update
  before update on public.meeting_minutes
  for each row execute function private.minutes_before_update();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.meeting_minutes enable row level security;
alter table public.minute_agenda_items enable row level security;

revoke all on public.meeting_minutes, public.minute_agenda_items from anon, authenticated;
grant select, insert, update, delete on public.meeting_minutes, public.minute_agenda_items to authenticated;

create policy "meeting_minutes: ver" on public.meeting_minutes
  for select to authenticated using (private.can_view_event(event_id));
create policy "meeting_minutes: criar" on public.meeting_minutes
  for insert to authenticated with check (private.can_view_event(event_id));
create policy "meeting_minutes: editar" on public.meeting_minutes
  for update to authenticated using (private.can_view_event(event_id)) with check (private.can_view_event(event_id));
create policy "meeting_minutes: excluir" on public.meeting_minutes
  for delete to authenticated using (private.can_view_event(event_id));

create policy "minute_agenda_items: ver" on public.minute_agenda_items
  for select to authenticated using (private.can_access_minutes(minutes_id));
create policy "minute_agenda_items: criar" on public.minute_agenda_items
  for insert to authenticated with check (private.can_access_minutes(minutes_id));
create policy "minute_agenda_items: editar" on public.minute_agenda_items
  for update to authenticated
  using (private.can_access_minutes(minutes_id)) with check (private.can_access_minutes(minutes_id));
create policy "minute_agenda_items: excluir" on public.minute_agenda_items
  for delete to authenticated using (private.can_access_minutes(minutes_id));

-- ---------------------------------------------------------------------------
-- Salvar ata + pauta numa transação só (roda como quem chamou: RLS vale)
-- ---------------------------------------------------------------------------

create function public.save_minutes(
  p_event_id uuid,
  p_items jsonb,                  -- [{ "title": "...", "discussed": true, "notes": "..." }] na ordem
  p_summary text default null,
  p_decisions text default null,
  p_action_items text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.meeting_minutes (event_id, summary, decisions, action_items)
  values (p_event_id, p_summary, p_decisions, p_action_items)
  on conflict (event_id) do update
    set summary = excluded.summary,
        decisions = excluded.decisions,
        action_items = excluded.action_items
  returning id into v_id;

  delete from public.minute_agenda_items where minutes_id = v_id;

  insert into public.minute_agenda_items (minutes_id, position, title, discussed, notes)
  select
    v_id,
    (ord - 1)::int,
    trim(i ->> 'title'),
    coalesce((i ->> 'discussed')::boolean, false),
    nullif(trim(i ->> 'notes'), '')
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(i, ord)
  where coalesce(trim(i ->> 'title'), '') <> '';

  return v_id;
end;
$$;

revoke all on function public.save_minutes(uuid, jsonb, text, text, text) from public, anon;
grant execute on function public.save_minutes(uuid, jsonb, text, text, text) to authenticated;
