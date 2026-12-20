-- seed.sql — datos ficticios para el ambiente de PRUEBAS (nunca en producción).
-- Personas inventadas; correos @example.com (dominio de ejemplo: los avisos no les escriben).
-- Se ejecuta sin petición (como una migración), así que los guards lo dejan pasar.
--
-- Cuentas:
--   profesores  11111111-…-0001 a 0005
--   apoderada   22222222-…-0001 (Carolina, con Tomás —NEE— y Sofía)
--   alumno adulto 22222222-…-0002 (Ignacio, universidad)

-- ── Cuentas ────────────────────────────────────────────────────────────────

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-0000-4000-8000-000000000001', 'camila.rojas@example.com',     '{"full_name":"Camila Rojas"}'),
  ('11111111-0000-4000-8000-000000000002', 'matias.fuentes@example.com',   '{"full_name":"Matías Fuentes"}'),
  ('11111111-0000-4000-8000-000000000003', 'valentina.soto@example.com',   '{"full_name":"Valentina Soto"}'),
  ('11111111-0000-4000-8000-000000000004', 'diego.munoz@example.com',      '{"full_name":"Diego Muñoz"}'),
  ('11111111-0000-4000-8000-000000000005', 'fernanda.contreras@example.com','{"full_name":"Fernanda Contreras"}'),
  ('22222222-0000-4000-8000-000000000001', 'carolina.perez@example.com',   '{"full_name":"Carolina Pérez"}'),
  ('22222222-0000-4000-8000-000000000002', 'ignacio.vera@example.com',     '{"full_name":"Ignacio Vera"}');

update public.profiles set role = 'provider'
where id in (
  '11111111-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002',
  '11111111-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000004',
  '11111111-0000-4000-8000-000000000005');

-- ── Profesores ─────────────────────────────────────────────────────────────

insert into public.providers (id, profile_id, slug, display_name, bio, verification_status, verified_at,
  credentials_valid_until, min_notice_hours, modalities, features, travel_buffer_min,
  home_area_code, space_address, video_link, rating_avg, rating_count) values
  ('44444444-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'camila-rojas', 'Camila Rojas',
   'Profesora de Matemática titulada, 8 años preparando la PAES M1 y M2. Clases con guías propias y ensayos corregidos.',
   'verified', now() - interval '8 months', now() + interval '10 months', 24,
   '{online,at_client}', '{nee}', 30, 'nunoa', null, 'https://meet.google.com/abc-defg-hij', 4.90, 23),
  ('44444444-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002', 'matias-fuentes', 'Matías Fuentes',
   'Profesor de Lenguaje e Historia. Comprensión lectora, redacción y PAES de Competencia Lectora.',
   'verified', now() - interval '1 year', now() + interval '6 months', 12,
   '{online,at_provider}', '{}', 0, 'nunoa', 'Av. Irarrázaval 0000, depto. 00 (dirección ficticia)',
   'https://meet.google.com/klm-nopq-rst', 4.60, 11),
  ('44444444-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000003', 'valentina-soto', 'Valentina Soto',
   'Profesora de Inglés con experiencia en colegios bilingües y alumnos con TDAH. Conversación, gramática y exámenes.',
   'verified', now() - interval '5 months', now() + interval '11 months', 24,
   '{online,at_client}', '{nee}', 45, 'las-condes', null, 'https://zoom.us/j/0000000000', 4.80, 17),
  ('44444444-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000004', 'diego-munoz', 'Diego Muñoz',
   'Ingeniero civil con magíster en Física. Física y Química de media, PAES de Ciencias y ramos de primer año de universidad.',
   'verified', now() - interval '10 days', now() + interval '1 year', 24,
   '{online,at_client,at_provider}', '{}', 30, 'maipu', 'Pasaje Ficticio 000, Maipú (dirección ficticia)',
   'https://meet.google.com/uvw-xyza-bcd', null, 0),
  ('44444444-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000005', 'fernanda-contreras', 'Fernanda Contreras',
   'Profesora de Biología y Ciencias. Apoyo a alumnos con dislexia y TEA; clases cortas y muy visuales.',
   'verified', now() - interval '2 years', now() + interval '3 months', 48,
   '{online}', '{nee}', 0, 'puente-alto', null, 'https://meet.google.com/efg-hijk-lmn', 4.95, 41);

update public.provider_terms set commission_pct = 24 where provider_id = '44444444-0000-4000-8000-000000000001';
update public.provider_terms set commission_pct = 18 where provider_id = '44444444-0000-4000-8000-000000000002';
update public.provider_terms set commission_pct = 20 where provider_id = '44444444-0000-4000-8000-000000000003';
update public.provider_terms set commission_pct = 20 where provider_id = '44444444-0000-4000-8000-000000000004';
update public.provider_terms set commission_pct = 15 where provider_id = '44444444-0000-4000-8000-000000000005';

insert into public.provider_subjects (provider_id, subject_code) values
  ('44444444-0000-4000-8000-000000000001', 'matematica'),
  ('44444444-0000-4000-8000-000000000002', 'lenguaje'),
  ('44444444-0000-4000-8000-000000000002', 'historia'),
  ('44444444-0000-4000-8000-000000000003', 'ingles'),
  ('44444444-0000-4000-8000-000000000004', 'fisica'),
  ('44444444-0000-4000-8000-000000000004', 'quimica'),
  ('44444444-0000-4000-8000-000000000004', 'calculo'),
  ('44444444-0000-4000-8000-000000000005', 'biologia'),
  ('44444444-0000-4000-8000-000000000005', 'ciencias');

-- ── Clases y tramos ────────────────────────────────────────────────────────

insert into public.offerings (id, provider_id, subject_code, levels, title, description, modalities, durations,
  max_party_size, published) values
  ('55555555-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001', 'matematica', '{media,paes}',
   'Matemática media y PAES M1/M2', 'Repaso por eje, ensayos cronometrados y corrección paso a paso.',
   '{online,at_client}', '{60,90,120}', 3, true),
  ('55555555-0000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000002', 'lenguaje', '{basica,media,paes}',
   'Lenguaje y comprensión lectora', 'Estrategias de lectura, vocabulario y redacción.',
   '{online,at_provider}', '{60,90}', 2, true),
  ('55555555-0000-4000-8000-000000000003', '44444444-0000-4000-8000-000000000002', 'historia', '{media,paes}',
   'Historia para la PAES', 'Contenidos, análisis de fuentes y ensayos.',
   '{online}', '{60,90}', 4, true),
  ('55555555-0000-4000-8000-000000000004', '44444444-0000-4000-8000-000000000003', 'ingles', '{basica,media,universidad}',
   'Inglés: conversación y gramática', 'Clases en inglés adaptadas al nivel del alumno.',
   '{online,at_client}', '{60,90}', 2, true),
  ('55555555-0000-4000-8000-000000000005', '44444444-0000-4000-8000-000000000004', 'fisica', '{media,paes,universidad}',
   'Física de media y universidad', 'Mecánica, electricidad y ondas, con ejercicios tipo PAES y certamen.',
   '{online,at_client,at_provider}', '{60,90,120}', 4, true),
  ('55555555-0000-4000-8000-000000000006', '44444444-0000-4000-8000-000000000005', 'biologia', '{basica,media,paes}',
   'Biología y Ciencias', 'Contenidos visuales, mapas conceptuales y preparación de pruebas.',
   '{online}', '{60}', 1, true);

insert into public.offering_price_tiers (offering_id, modality_group, min_party, per_learner_hour_clp) values
  ('55555555-0000-4000-8000-000000000001', 'online', 1, 18000),
  ('55555555-0000-4000-8000-000000000001', 'online', 2, 15000),
  ('55555555-0000-4000-8000-000000000001', 'in_person', 1, 22000),
  ('55555555-0000-4000-8000-000000000001', 'in_person', 2, 18000),
  ('55555555-0000-4000-8000-000000000002', 'online', 1, 15000),
  ('55555555-0000-4000-8000-000000000002', 'in_person', 1, 18000),
  ('55555555-0000-4000-8000-000000000003', 'online', 1, 15000),
  ('55555555-0000-4000-8000-000000000003', 'online', 3, 11000),
  ('55555555-0000-4000-8000-000000000004', 'online', 1, 20000),
  ('55555555-0000-4000-8000-000000000004', 'in_person', 1, 25000),
  ('55555555-0000-4000-8000-000000000005', 'online', 1, 17000),
  ('55555555-0000-4000-8000-000000000005', 'online', 2, 14000),
  ('55555555-0000-4000-8000-000000000005', 'in_person', 1, 20000),
  ('55555555-0000-4000-8000-000000000005', 'in_person', 2, 16000),
  ('55555555-0000-4000-8000-000000000006', 'online', 1, 16000);

-- ── Horario y cobertura ────────────────────────────────────────────────────

insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time)
select p.id, d, '15:00', '21:00'
from (values ('44444444-0000-4000-8000-000000000001'::uuid), ('44444444-0000-4000-8000-000000000002'),
             ('44444444-0000-4000-8000-000000000003'), ('44444444-0000-4000-8000-000000000004'),
             ('44444444-0000-4000-8000-000000000005')) p(id),
     generate_series(1, 5) d;

insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time) values
  ('44444444-0000-4000-8000-000000000001', 6, '09:00', '14:00'),
  ('44444444-0000-4000-8000-000000000003', 6, '10:00', '13:00'),
  ('44444444-0000-4000-8000-000000000004', 6, '09:00', '18:00');

insert into public.provider_coverage (provider_id, area_code) values
  ('44444444-0000-4000-8000-000000000001', 'nunoa'),
  ('44444444-0000-4000-8000-000000000001', 'providencia'),
  ('44444444-0000-4000-8000-000000000001', 'la-reina'),
  ('44444444-0000-4000-8000-000000000001', 'macul'),
  ('44444444-0000-4000-8000-000000000003', 'las-condes'),
  ('44444444-0000-4000-8000-000000000003', 'vitacura'),
  ('44444444-0000-4000-8000-000000000003', 'lo-barnechea'),
  ('44444444-0000-4000-8000-000000000004', 'maipu'),
  ('44444444-0000-4000-8000-000000000004', 'cerrillos'),
  ('44444444-0000-4000-8000-000000000004', 'estacion-central');

-- ── Alumnos ────────────────────────────────────────────────────────────────

insert into public.learners (id, account_id, full_name, level_code, needs_nee, nee_notes) values
  ('33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Tomás Pérez', 'media', true,
   'TDAH: le ayudan las pausas cortas cada 20 minutos.'),
  ('33333333-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'Sofía Pérez', 'basica', false, null),
  ('33333333-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000002', 'Ignacio Vera', 'universidad', false, null);
