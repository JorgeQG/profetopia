-- Seguridad: qué lee y qué escribe cada uno. Cada punto viene de un caso real de Eatopía
-- o de la privacidad de alumnos menores (docs/seguridad.md).
begin;

do $$
declare
  carolina constant uuid := '22222222-0000-4000-8000-000000000001';
  ignacio constant uuid := '22222222-0000-4000-8000-000000000002';
  camila_user constant uuid := '11111111-0000-4000-8000-000000000001';
  matias_user constant uuid := '11111111-0000-4000-8000-000000000002';
  tomas constant uuid := '33333333-0000-4000-8000-000000000001';
  ignacio_l constant uuid := '33333333-0000-4000-8000-000000000003';
  mat constant uuid := '55555555-0000-4000-8000-000000000001';
  t timestamptz := tests.next_local(2, '16:00');
  b_carolina uuid;
  b_ignacio uuid;
  n integer;
  notes text;
  link text;
  pr public.providers;
  anon_fns text[];
  auth_fns text[];
begin
  b_carolina := tests.book(carolina, mat, t, 60, 'online', 'media', 1, null, array[tomas]);
  b_ignacio := tests.book(ignacio, mat, t + interval '2 hours', 60, 'online', 'paes', 1, null, array[ignacio_l]);

  -- ── Reservas: cada uno ve lo suyo y nadie las escribe por la API
  perform tests.act_as(carolina);
  perform tests.check('el cliente ve solo sus reservas',
    (select count(*) from public.bookings) = 1 and exists (select 1 from public.bookings where id = b_carolina));
  perform tests.expect_error('el cliente no se marca la reserva como pagada',
    format($q$update public.bookings set status = 'confirmed' where id = %L$q$, b_carolina), 'permission denied');
  perform tests.expect_error('el cliente no inserta reservas a mano',
    format($q$insert into public.bookings (client_id, offering_id, starts_at, duration_min, modality, level_code, party_size)
             values (%L, %L, %L, 60, 'online', 'media', 1)$q$, carolina, mat, t + interval '3 hours'), 'permission denied');
  perform tests.expect_error('el cliente no lee cotizaciones', $q$select 1 from public.quotes$q$, 'permission denied');

  perform tests.act_as(ignacio);
  perform tests.check('otra cuenta no ve la reserva de Carolina',
    not exists (select 1 from public.bookings where id = b_carolina));
  perform tests.check('otra cuenta no ve los alumnos de Carolina',
    not exists (select 1 from public.learners where account_id = carolina));
  perform tests.check('otra cuenta no ve quiénes van a la clase de Carolina',
    not exists (select 1 from public.booking_learners where booking_id = b_carolina));
  perform tests.expect_error('otra cuenta no pide los alumnos de una clase ajena',
    format('select * from public.get_booking_learners(%L)', b_carolina), 'Clase no encontrada');
  perform tests.expect_error('otra cuenta no pide el enlace de una clase ajena',
    format('select * from public.get_booking_meeting_info(%L)', b_carolina), 'Clase no encontrada');
  perform tests.expect_error('una cuenta no crea alumnos en otra cuenta',
    format($q$insert into public.learners (account_id, full_name, level_code) values (%L, 'Intruso', 'media')$q$, carolina),
    'row-level security');

  -- ── Perfil: el rol no se cambia por la API
  perform tests.expect_error('nadie se hace admin editando su perfil',
    format($q$update public.profiles set role = 'admin' where id = %L$q$, ignacio), 'permission denied');

  -- ── Profesor: ve sus clases, no las ajenas; no se verifica solo
  perform tests.act_as(camila_user);
  perform tests.check('la profesora ve sus dos reservas', (select count(*) from public.bookings) = 2);
  perform tests.check('la profesora ve quiénes van', (select count(*) from public.booking_learners) = 2);
  perform tests.check('la profesora no ve las clases de otro profesor',
    not exists (select 1 from public.offerings where provider_id <> public.current_provider_id()));
  perform tests.expect_error('la profesora no cambia su estado de verificación',
    $q$update public.providers set verification_status = 'pending' where slug = 'camila-rojas'$q$, 'solo por su función');
  perform tests.expect_error('la profesora no extiende sus certificados',
    $q$update public.providers set credentials_valid_until = now() + interval '5 years' where slug = 'camila-rojas'$q$,
    'solo por su función');
  perform tests.expect_error('la profesora no toca su recargo',
    $q$update public.provider_terms set penalty_surcharge_pct = 0$q$, 'permission denied');
  perform tests.expect_error('la puja no sale del rango 15–30',
    $q$update public.provider_terms set commission_pct = 35$q$, 'violates check constraint');
  update public.provider_terms set commission_pct = 22;
  perform tests.check('la profesora cambia su puja dentro del rango',
    (select commission_pct from public.provider_terms) = 22);
  perform tests.expect_error('la profesora no se aprueba materias',
    format($q$insert into public.provider_subjects (provider_id, subject_code) values (%L, 'ingles')$q$,
      public.current_provider_id()), 'permission denied');
  perform tests.expect_error('no publica clases de una materia no aprobada',
    format($q$insert into public.offerings (provider_id, subject_code, levels, title, modalities)
             values (%L, 'ingles', '{media}', 'Inglés', '{online}')$q$, public.current_provider_id()), 'no está aprobada');
  perform tests.expect_error('una modalidad desconocida no entra',
    format($q$insert into public.offerings (provider_id, subject_code, levels, title, modalities)
             values (%L, 'matematica', '{media}', 'Mate', '{teletransporte}')$q$, public.current_provider_id()),
    'violates check constraint');

  -- Nota NEE: el profesor no la ve hasta confirmar
  select l.nee_notes into notes from public.get_booking_learners(b_carolina) l where l.seat = 1;
  perform tests.check('antes de confirmar, el profesor no ve la nota NEE', notes is null);
  perform tests.expect_error('el profesor no confirma una clase sin pagar',
    format('select public.acknowledge_booking(%L)', b_carolina), 'No puedes confirmar');
  perform tests.act_as(matias_user);
  perform tests.expect_error('otro profesor no pide los alumnos de una clase ajena',
    format('select * from public.get_booking_learners(%L)', b_carolina), 'Clase no encontrada');

  -- Pagada y confirmada: ahora sí
  perform tests.act_as_service();
  perform public.record_provider_payment(b_carolina, 'mp-test-1', (select total_clp from public.bookings where id = b_carolina));
  perform tests.act_as(carolina);
  perform tests.expect_error('el enlace no se entrega antes de que el profesor confirme',
    format('select * from public.get_booking_meeting_info(%L)', b_carolina), 'Disponible cuando');
  perform tests.act_as(camila_user);
  perform public.acknowledge_booking(b_carolina);
  select l.nee_notes into notes from public.get_booking_learners(b_carolina) l where l.seat = 1;
  perform tests.check('confirmada, el profesor ve la nota NEE', notes like 'TDAH%');
  perform tests.act_as(carolina);
  select m.video_link into link from public.get_booking_meeting_info(b_carolina) m;
  perform tests.check('confirmada, el cliente recibe el enlace de videollamada', link like 'https://meet.google.com/%');

  -- ── Un profesor nuevo nace sin verificar aunque lo pida
  perform tests.act_as(ignacio);
  insert into public.providers (profile_id, slug, display_name, verification_status, credentials_valid_until)
  values (ignacio, 'ignacio-vera', 'Ignacio Vera', 'verified', now() + interval '1 year');
  select * into pr from public.providers where profile_id = ignacio;
  perform tests.check('un profesor nuevo nace unsubmitted y sin certificados',
    pr.verification_status = 'unsubmitted' and pr.credentials_valid_until is null);
  perform tests.check('y con su comisión por defecto (20%)',
    (select commission_pct from public.provider_terms where provider_id = pr.id) = 20);

  -- ── Funciones: solo las abiertas a propósito
  perform tests.act_as(carolina);
  perform tests.expect_error('un cliente no registra pagos',
    format('select public.record_provider_payment(%L, %L, 1)', b_carolina, 'x'), 'permission denied');
  perform tests.expect_error('un cliente no vence reservas', 'select public.expire_unpaid_bookings()', 'permission denied');

  perform tests.act_as_system();
  select array_agg(p.proname::text order by p.proname) into anon_fns
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute');
  perform tests.check('anon ejecuta solo la búsqueda y los catálogos de los CHECK',
    anon_fns = array['allowed_durations', 'featured_offerings', 'modality_codes', 'party_size_limit', 'provider_feature_codes', 'search_offerings']);

  select array_agg(p.proname::text order by p.proname) into auth_fns
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute');
  perform tests.check('authenticated ejecuta solo lo abierto a propósito',
    auth_fns = array['acknowledge_booking', 'admin_can', 'admin_review_provider', 'allowed_durations', 'auth_role',
                     'become_provider', 'claim_quote', 'current_provider_id', 'featured_offerings',
                     'get_booking_learners', 'get_booking_meeting_info', 'is_admin', 'is_system_context',
                     'is_trusted_writer', 'modality_codes', 'party_size_limit', 'provider_document_kinds',
                     'provider_feature_codes', 'search_offerings', 'submit_provider_application']);

  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  perform tests.check('RLS activado en todas las tablas', n = 0);
end
$$;

rollback;
