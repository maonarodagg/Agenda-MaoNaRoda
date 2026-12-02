-- Testes das atas (RN-12: quem vê o evento vê e edita a ata).
-- A, B e C são membros; D não é. A cria P (pessoal), G (grupo com B) e T (equipe), cada um com ata.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.create_user(p_id uuid, p_email text) returns void
language sql as $$
  insert into auth.users (id, email, raw_user_meta_data, aud, role, email_confirmed_at)
  values (p_id, p_email, '{}'::jsonb, 'authenticated', 'authenticated', now());
$$;

create function tests.login_as(p_id uuid) returns void
language sql as $$
  select set_config('role', 'authenticated', true);
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

create function tests.login_anon() returns void
language sql as $$
  select set_config('role', 'anon', true);
  select set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;

create function tests.logout() returns void
language sql as $$
  select set_config('role', 'postgres', true);
  select set_config('request.jwt.claims', '', true);
$$;

-- Começa do zero (tudo volta no rollback do fim)
delete from public.events;
delete from public.invites;
delete from public.team_members;
delete from public.team;
delete from auth.users;

select tests.create_user('00000000-0000-0000-0000-00000000000a', 'a@teste.com');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'b@teste.com');
select tests.create_user('00000000-0000-0000-0000-00000000000c', 'c@teste.com');
select tests.create_user('00000000-0000-0000-0000-00000000000d', 'd@teste.com');
insert into public.team (name, owner_id) values ('Equipe', '00000000-0000-0000-0000-00000000000a');
insert into public.team_members (user_id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');

select tests.login_as('00000000-0000-0000-0000-00000000000a');
insert into public.events (id, title, start_at, end_at, visibility) values
  ('20000000-0000-0000-0000-000000000001', 'Pessoal', now(), now(), 'personal'),
  ('20000000-0000-0000-0000-000000000002', 'Grupo', now(), now(), 'group'),
  ('20000000-0000-0000-0000-000000000003', 'Equipe', now(), now(), 'team');
insert into public.event_participants (event_id, user_id)
  values ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b');

-- A escreve as três atas
select lives_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000001',
  p_items => '[{"title": "Item pessoal"}]'::jsonb, p_summary => 'resumo P')$$, 'A cria ata do evento pessoal');
select lives_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000002',
  p_items => '[{"title": "Item grupo"}]'::jsonb, p_summary => 'resumo G')$$, 'A cria ata do evento de grupo');
select lives_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000003',
  p_items => '[{"title": "Abertura", "discussed": true, "notes": "ok"}, {"title": "  "}, {"title": "Orçamento"}]'::jsonb,
  p_summary => 'resumo T', p_decisions => 'decidido X', p_action_items => 'Bia faz Y')$$, 'A cria ata do evento de equipe');

select results_eq(
  $$select title, discussed from public.minute_agenda_items i join public.meeting_minutes m on m.id = i.minutes_id
    where m.event_id = '20000000-0000-0000-0000-000000000003' order by position$$,
  $$values ('Abertura', true), ('Orçamento', false)$$,
  'pauta salva na ordem, item vazio ignorado'
);

-- B: participante do grupo
select tests.login_as('00000000-0000-0000-0000-00000000000b');
select results_eq(
  'select summary from public.meeting_minutes order by summary',
  $$values ('resumo G'), ('resumo T')$$,
  'B vê as atas do grupo e da equipe, NÃO a do evento pessoal'
);
select lives_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000002',
  p_items => '[{"title": "Item grupo", "discussed": true}]'::jsonb, p_summary => 'G editado pela B')$$,
  'B edita a ata do grupo');

-- C: membro que não participa do grupo
select tests.login_as('00000000-0000-0000-0000-00000000000c');
select results_eq(
  'select summary from public.meeting_minutes',
  $$values ('resumo T')$$,
  'C vê só a ata do evento de equipe'
);
select is(
  (select count(*)::int from public.minute_agenda_items i join public.meeting_minutes m on m.id = i.minutes_id
   where m.event_id <> '20000000-0000-0000-0000-000000000003'),
  0, 'C não vê itens de pauta de outras atas'
);
select lives_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000003',
  p_items => '[{"title": "Abertura", "discussed": true}]'::jsonb, p_summary => 'T editado pelo C')$$,
  'C (não participante) edita a ata de equipe (RN-12)');
select is(
  (select updated_by from public.meeting_minutes where event_id = '20000000-0000-0000-0000-000000000003'),
  '00000000-0000-0000-0000-00000000000c'::uuid, 'ata guarda quem editou por último'
);
select throws_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000002',
  p_items => '[]'::jsonb, p_summary => 'invasão')$$, '42501', null, 'C não escreve na ata do grupo');
select throws_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000001',
  p_items => '[]'::jsonb, p_summary => 'invasão')$$, '42501', null, 'C não escreve na ata pessoal da A');
-- A confere que as tentativas do C não pegaram
select tests.login_as('00000000-0000-0000-0000-00000000000a');
select is(
  (select summary from public.meeting_minutes where event_id = '20000000-0000-0000-0000-000000000002'),
  'G editado pela B', 'ata do grupo intacta depois da tentativa do C'
);
select is(
  (select summary from public.meeting_minutes where event_id = '20000000-0000-0000-0000-000000000001'),
  'resumo P', 'ata pessoal intacta depois da tentativa do C'
);

-- D: conta fora da equipe
select tests.login_as('00000000-0000-0000-0000-00000000000d');
select is((select count(*)::int from public.meeting_minutes), 0, 'não-membro não vê atas');
select is((select count(*)::int from public.minute_agenda_items), 0, 'não-membro não vê pauta');
select throws_ok($$select public.save_minutes(p_event_id => '20000000-0000-0000-0000-000000000003',
  p_items => '[]'::jsonb)$$, '42501', null, 'não-membro não escreve ata');

select tests.login_anon();
select throws_ok('select * from public.meeting_minutes', '42501', null, 'anon não lê atas');

-- Excluir o evento exclui a ata (RF-41)
select tests.login_as('00000000-0000-0000-0000-00000000000a');
delete from public.events where id = '20000000-0000-0000-0000-000000000003';
select tests.logout();
select is(
  (select count(*)::int from public.meeting_minutes where event_id = '20000000-0000-0000-0000-000000000003'),
  0, 'excluir o evento exclui a ata'
);
select is((select count(*)::int from public.minute_agenda_items), 2, 'itens da ata excluída somem junto');

select * from finish();
rollback;
