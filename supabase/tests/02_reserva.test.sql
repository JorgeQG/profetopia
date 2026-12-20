-- Cotización y reserva: precio garantizado, dinero congelado, agenda protegida.
begin;

do $$
declare
  carolina constant uuid := '22222222-0000-4000-8000-000000000001';
  ignacio constant uuid := '22222222-0000-4000-8000-000000000002';
  camila_user constant uuid := '11111111-0000-4000-8000-000000000001';
  tomas constant uuid := '33333333-0000-4000-8000-000000000001';   -- NEE
  sofia constant uuid := '33333333-0000-4000-8000-000000000002';
  ignacio_l constant uuid := '33333333-0000-4000-8000-000000000003';
  mat constant uuid := '55555555-0000-4000-8000-000000000001';     -- Camila (NEE)
  fis constant uuid := '55555555-0000-4000-8000-000000000005';     -- Diego (sin NEE)
  t timestamptz := tests.next_local(2, '16:00');
  t2 timestamptz := tests.next_local(4, '16:00');
  q uuid;
  q2 uuid;
  b uuid;
  b_again uuid;
  bk public.bookings;
  camila_learner uuid;
begin
  -- Solo el servidor (service role) cotiza
  perform tests.act_as(null);
  perform tests.expect_error('anon no cotiza directo',
    format('select public.create_quote(%L, %L, 90, %L, %L, 1, null, false)', mat, t, 'online', 'media'), 'permission denied');
  perform tests.act_as(carolina);
  perform tests.expect_error('un cliente no cotiza directo',
    format('select public.create_quote(%L, %L, 90, %L, %L, 1, null, false)', mat, t, 'online', 'media'), 'permission denied');

  perform tests.act_as_service();
  q := public.create_quote(mat, t, 90, 'online', 'media', 1, null, false);
  perform tests.check('el servidor crea la cotización', q is not null);

  perform tests.act_as(null);
  perform tests.expect_error('anon no reclama una cotización',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, tomas), 'permission denied');

  perform tests.act_as(ignacio);
  perform tests.expect_error('no se puede reservar con alumnos de otra cuenta',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, tomas), 'Alumno no válido');
  perform tests.act_as(carolina);
  perform tests.expect_error('el número de alumnos debe calzar',
    format('select public.claim_quote(%L, array[%L, %L]::uuid[])', q, tomas, sofia), 'La clase es para 1');
  perform tests.expect_error('al menos un alumno de la cuenta',
    format('select public.claim_quote(%L, %L::uuid[], array[%L])', q, '{}', 'Martina López'), 'al menos un alumno');

  b := public.claim_quote(q, array[tomas]);
  select * into bk from public.bookings where id = b;
  perform tests.check('la reserva nace esperando el pago', bk.status = 'pending_payment');
  perform tests.check('retiene el horario 30 minutos',
    bk.payment_deadline between now() + interval '29 minutes' and now() + interval '31 minutes');
  perform tests.check('subtotal: $18.000 × 90 min = $27.000', bk.subtotal_clp = 27000 and bk.total_clp = 27000);
  perform tests.check('IVA congelado en la reserva', bk.vat_bp = 1900);
  perform tests.check('neto $22.689', bk.net_total_clp = 22689);
  perform tests.check('comisión de Camila (24%) = $5.445', bk.commission_pct = 24 and bk.commission_clp = 5445);
  perform tests.check('al profesor $17.244', bk.provider_payout_clp = 17244);
  perform tests.check('sin programa de lanzamiento (verificada hace 8 meses)', not bk.launch_program);
  perform tests.check('online aparta solo la clase', bk.blocked_range = tstzrange(t, t + interval '90 minutes'));
  perform tests.check('online no guarda comuna ni dirección', bk.area_code is null and bk.address_line is null);
  perform tests.check('Tomás tiene NEE: la clase queda marcada', bk.needs_nee);
  perform tests.check('el alumno queda copiado en la reserva',
    (select full_name from public.booking_learners where booking_id = b and position = 1) = 'Tomás Pérez');

  b_again := public.claim_quote(q, array[tomas]);
  perform tests.check('volver al mismo checkout devuelve la misma reserva', b_again = b);
  perform tests.act_as(ignacio);
  perform tests.expect_error('otra cuenta no usa una cotización ya usada',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, ignacio_l), 'ya se usó');

  -- El horario tomado ya no se ofrece, ni se cotiza
  perform tests.act_as(null);
  perform tests.check('el horario tomado desaparece de la búsqueda',
    not exists (select 1 from public.search_offerings('matematica', 'media', 'online', null, t + interval '30 minutes', 60, 1, false)));
  perform tests.act_as_service();
  perform tests.expect_error('no se cotiza un horario tomado',
    format('select public.create_quote(%L, %L, 60, %L, %L, 1, null, false)', mat, t + interval '30 minutes', 'online', 'media'),
    'no está disponible');
  q2 := public.create_quote(mat, t + interval '90 minutes', 60, 'online', 'media', 1, null, false);
  perform tests.check('online: la clase siguiente puede empezar justo al terminar', q2 is not null);

  -- Dos cotizaciones del mismo horario: solo una se convierte en reserva
  q := public.create_quote(mat, t2 + interval '3 hours', 60, 'online', 'media', 1, null, false);
  q2 := public.create_quote(mat, t2 + interval '3 hours', 60, 'online', 'media', 1, null, false);
  perform tests.act_as(carolina);
  perform public.claim_quote(q, array[sofia]);
  perform tests.act_as(ignacio);
  perform tests.expect_error('la segunda cotización del mismo horario ya no reserva',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q2, ignacio_l), 'ya no está disponible');

  -- La restricción EXCLUDE es el respaldo ante una carrera (sin la revisión previa)
  perform tests.act_as_system();
  select * into bk from public.bookings where id = b;
  alter table public.bookings disable trigger bookings_prepare;
  perform tests.expect_error('EXCLUDE rechaza dos reservas vivas superpuestas',
    format($q$insert into public.bookings (client_id, provider_id, offering_id, modality, subject_code, level_code,
      duration_min, starts_at, ends_at, blocked_range, party_size, payment_deadline, subtotal_clp, total_clp, vat_bp,
      net_total_clp, commission_pct, commission_clp, provider_payout_clp)
      values (%L, %L, %L, 'online', 'matematica', 'media', 60, %L, %L, %L, 1, now(), 1, 1, 1900, 1, 20, 0, 1)$q$,
      ignacio, bk.provider_id, mat, t, t + interval '1 hour', tstzrange(t, t + interval '1 hour')),
    'bookings_no_overlap');
  alter table public.bookings enable trigger bookings_prepare;

  -- A domicilio: dirección obligatoria y margen de traslado (30 min) antes y después
  perform tests.act_as_service();
  q := public.create_quote(mat, t2, 60, 'at_client', 'media', 1, 'nunoa', false);
  perform tests.act_as(carolina);
  perform tests.expect_error('a domicilio sin dirección no se reserva',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, sofia), 'Falta la dirección');
  b := public.claim_quote(q, array[sofia], '{}', 'Av. Ficticia 123, depto. 4');
  perform tests.act_as_system();
  select * into bk from public.bookings where id = b;
  perform tests.check('a domicilio: $22.000 por 60 min', bk.subtotal_clp = 22000);
  perform tests.check('a domicilio aparta 30 min antes y después',
    bk.blocked_range = tstzrange(t2 - interval '30 minutes', t2 + interval '90 minutes'));
  perform tests.check('a domicilio guarda comuna y dirección', bk.area_code = 'nunoa' and bk.address_line like 'Av. Ficticia%');
  perform tests.act_as_service();
  perform tests.expect_error('online justo después de una clase a domicilio: choca con el traslado',
    format('select public.create_quote(%L, %L, 60, %L, %L, 1, null, false)', mat, t2 + interval '60 minutes', 'online', 'media'),
    'no está disponible');
  q := public.create_quote(mat, t2 + interval '90 minutes', 60, 'online', 'media', 1, null, false);
  perform tests.check('online después del margen de traslado: se puede', q is not null);

  -- Grupo con acompañante de otra familia
  q := public.create_quote(mat, t + interval '3 hours', 60, 'online', 'media', 2, null, false);
  perform tests.act_as(carolina);
  b := public.claim_quote(q, array[sofia], array['Martina López']);
  perform tests.act_as_system();
  select * into bk from public.bookings where id = b;
  perform tests.check('grupo de 2: tramo de $15.000 por alumno-hora = $30.000', bk.subtotal_clp = 30000);
  perform tests.check('el acompañante queda como segundo alumno, sin perfil',
    (select learner_id is null and full_name = 'Martina López' from public.booking_learners where booking_id = b and position = 2));

  -- NEE forzado: un alumno con NEE no se reserva con un profesor sin esa experiencia
  b := null;
  perform tests.act_as_service();
  q := public.create_quote(fis, t, 60, 'online', 'media', 1, null, false);
  perform tests.act_as(carolina);
  perform tests.expect_error('alumno con NEE + profesor sin NEE: la base lo rechaza',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, tomas), 'ya no está disponible');
  b := public.claim_quote(q, array[sofia]);
  perform tests.check('el mismo horario sí se reserva para un alumno sin NEE', b is not null);

  -- Nadie reserva sus propias clases
  perform tests.act_as(camila_user);
  insert into public.learners (account_id, full_name, level_code)
  values (camila_user, 'Hijo de Camila', 'media') returning id into camila_learner;
  perform tests.act_as_service();
  q := public.create_quote(mat, t + interval '4 hours', 60, 'online', 'media', 1, null, false);
  perform tests.act_as(camila_user);
  perform tests.expect_error('una profesora no reserva sus propias clases',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, camila_learner), 'propias clases');

  -- Antes de la apertura nadie reserva
  perform tests.act_as_system();
  insert into public.platform_schedule (key, value) values ('opening_at', now() + interval '10 days');
  perform tests.act_as_service();
  q := public.create_quote(mat, tests.next_local(3, '16:00'), 60, 'online', 'media', 1, null, false);
  perform tests.act_as(ignacio);
  perform tests.expect_error('antes de la apertura no se reserva',
    format('select public.claim_quote(%L, array[%L]::uuid[])', q, ignacio_l), 'Profetopía abre el');
end
$$;

rollback;
