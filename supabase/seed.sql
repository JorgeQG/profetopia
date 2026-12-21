-- seed.sql — datos ficticios para el ambiente de PRUEBAS (nunca en producción).
-- Personas inventadas; correos @example.com (dominio reservado: los avisos no les llegan a nadie).
-- Se ejecuta sin petición (como una migración), así que los guards lo dejan pasar.
--
-- INGRESO: todas las cuentas entran con su correo y la contraseña de prueba común,
-- definida una sola vez abajo (CTE "pw"). El repo es público y la base de pruebas solo
-- tiene datos ficticios: por eso la contraseña puede vivir aquí. Producción no carga este archivo.
--
-- Notas de los profes: escala chilena 1,0–7,0 (Benjamín tiene un 3,8 para ver una nota roja).
--
-- Cuentas (correo → rol):
--   admin@example.com                 equipo (todos los permisos)
--   camila.rojas@example.com          profesora verificada · Matemática · NEE · online y a domicilio
--   matias.fuentes@example.com        profesor verificado · Lenguaje e Historia · donde el profe (Ñuñoa)
--   valentina.soto@example.com        profesora verificada · Inglés · NEE · a domicilio en Las Condes
--   diego.munoz@example.com           profesor verificado hace 10 días (programa de lanzamiento) · Física, Química, Cálculo
--   fernanda.contreras@example.com    profesora verificada · Biología y Ciencias · NEE · online
--   andres.salinas@example.com        profesor verificado · Filosofía · donde el profe (Providencia)
--   javiera.morales@example.com       profesora verificada · Álgebra y Estadística · universidad · online
--   benjamin.araya@example.com        profesor verificado · Programación · online y a domicilio
--   isidora.reyes@example.com         profesora verificada · Matemática básica · NEE · a domicilio en La Florida
--   constanza.lagos@example.com       postulación EN REVISIÓN (Química), con documentos
--   felipe.castro@example.com         postulación EN REVISIÓN (Inglés y Lenguaje), con documentos
--   rodrigo.pizarro@example.com       postulación RECHAZADA (título no corresponde)
--   martina.vidal@example.com         profesora que empezó a postular y no ha enviado
--   carolina.perez@example.com        apoderada · Tomás (media, NEE) y Sofía (básica)
--   paula.henriquez@example.com       apoderada · Agustín (media, NEE) y Emilia (PAES)
--   marcela.ortiz@example.com         apoderada · Lucas (básica)
--   ignacio.vera@example.com          alumno adulto (universidad)
--
-- Los documentos de los profesores del seed apuntan a archivos que NO existen en Storage:
-- el panel del equipo lo dice. Para probar la subida real, postula con una cuenta nueva.

-- ── Cuentas ────────────────────────────────────────────────────────────────

with pw as (
  select extensions.crypt('Profetopia.prueba.2026', extensions.gen_salt('bf')) as hash
)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change_token_current,
  email_change, phone_change, phone_change_token, reauthentication_token)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, pw.hash, now(),
       '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(),
       '', '', '', '', '', '', '', ''
from pw, (values
  ('99999999-0000-4000-8000-000000000001', 'admin@example.com',              'Equipo Profetopía'),
  ('11111111-0000-4000-8000-000000000001', 'camila.rojas@example.com',       'Camila Rojas'),
  ('11111111-0000-4000-8000-000000000002', 'matias.fuentes@example.com',     'Matías Fuentes'),
  ('11111111-0000-4000-8000-000000000003', 'valentina.soto@example.com',     'Valentina Soto'),
  ('11111111-0000-4000-8000-000000000004', 'diego.munoz@example.com',        'Diego Muñoz'),
  ('11111111-0000-4000-8000-000000000005', 'fernanda.contreras@example.com', 'Fernanda Contreras'),
  ('11111111-0000-4000-8000-000000000006', 'andres.salinas@example.com',     'Andrés Salinas'),
  ('11111111-0000-4000-8000-000000000007', 'javiera.morales@example.com',    'Javiera Morales'),
  ('11111111-0000-4000-8000-000000000008', 'benjamin.araya@example.com',     'Benjamín Araya'),
  ('11111111-0000-4000-8000-000000000009', 'isidora.reyes@example.com',      'Isidora Reyes'),
  ('11111111-0000-4000-8000-000000000010', 'constanza.lagos@example.com',    'Constanza Lagos'),
  ('11111111-0000-4000-8000-000000000011', 'felipe.castro@example.com',      'Felipe Castro'),
  ('11111111-0000-4000-8000-000000000012', 'rodrigo.pizarro@example.com',    'Rodrigo Pizarro'),
  ('11111111-0000-4000-8000-000000000013', 'martina.vidal@example.com',      'Martina Vidal'),
  ('22222222-0000-4000-8000-000000000001', 'carolina.perez@example.com',     'Carolina Pérez'),
  ('22222222-0000-4000-8000-000000000002', 'ignacio.vera@example.com',       'Ignacio Vera'),
  ('22222222-0000-4000-8000-000000000003', 'paula.henriquez@example.com',    'Paula Henríquez'),
  ('22222222-0000-4000-8000-000000000004', 'marcela.ortiz@example.com',      'Marcela Ortiz')
) as u(id, email, full_name);

-- Identidad de correo: sin ella, Supabase no deja entrar con contraseña.
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email like '%@example.com';

update public.profiles set phone = '+5699' || lpad((row_number)::text, 7, '0')
from (select id, row_number() over (order by id) from public.profiles) n
where n.id = profiles.id;

update public.profiles set role = 'admin' where id = '99999999-0000-4000-8000-000000000001';
insert into public.admin_permissions (profile_id, permission)
values ('99999999-0000-4000-8000-000000000001', 'all');

update public.profiles set role = 'provider' where id::text like '11111111-%';

-- ── Profesores ─────────────────────────────────────────────────────────────

insert into public.providers (id, profile_id, slug, display_name, bio, verification_status, verified_at,
  credentials_valid_until, min_notice_hours, modalities, features, travel_buffer_min,
  home_area_code, space_address, video_link, rating_avg, rating_count,
  degree_title, degree_institution, submitted_at, review_note) values
  ('44444444-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'camila-rojas', 'Camila Rojas',
   'Profesora de Matemática titulada, 8 años preparando la PAES M1 y M2. Clases con guías propias y ensayos corregidos.',
   'verified', now() - interval '8 months', now() + interval '10 months', 24,
   '{online,at_client}', '{nee}', 30, 'nunoa', null, 'https://meet.google.com/abc-defg-hij', 6.9, 23,
   'Profesora de Educación Media en Matemática', 'Universidad de Santiago de Chile', now() - interval '8 months', null),
  ('44444444-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002', 'matias-fuentes', 'Matías Fuentes',
   'Profesor de Lenguaje e Historia. Comprensión lectora, redacción y PAES de Competencia Lectora.',
   'verified', now() - interval '1 year', now() + interval '6 months', 12,
   '{online,at_provider}', '{}', 0, 'nunoa', 'Av. Irarrázaval 0000, depto. 00 (dirección ficticia)',
   'https://meet.google.com/klm-nopq-rst', 6.4, 11,
   'Profesor de Castellano y Comunicación', 'Pontificia Universidad Católica de Chile', now() - interval '1 year', null),
  ('44444444-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000003', 'valentina-soto', 'Valentina Soto',
   'Profesora de Inglés con experiencia en colegios bilingües y alumnos con TDAH. Conversación, gramática y exámenes.',
   'verified', now() - interval '5 months', now() + interval '11 months', 24,
   '{online,at_client}', '{nee}', 45, 'las-condes', null, 'https://zoom.us/j/0000000000', 6.7, 17,
   'Profesora de Inglés', 'Universidad Metropolitana de Ciencias de la Educación', now() - interval '5 months', null),
  ('44444444-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000004', 'diego-munoz', 'Diego Muñoz',
   'Ingeniero civil con magíster en Física. Física y Química de media, PAES de Ciencias y ramos de primer año de universidad.',
   'verified', now() - interval '10 days', now() + interval '1 year', 24,
   '{online,at_client,at_provider}', '{}', 30, 'maipu', 'Pasaje Ficticio 000, Maipú (dirección ficticia)',
   'https://meet.google.com/uvw-xyza-bcd', null, 0,
   'Ingeniero Civil, Magíster en Ciencias Físicas', 'Universidad de Chile', now() - interval '20 days', null),
  ('44444444-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000005', 'fernanda-contreras', 'Fernanda Contreras',
   'Profesora de Biología y Ciencias. Apoyo a alumnos con dislexia y TEA; clases cortas y muy visuales.',
   'verified', now() - interval '2 years', now() + interval '3 months', 48,
   '{online}', '{nee}', 0, 'puente-alto', null, 'https://meet.google.com/efg-hijk-lmn', 6.9, 41,
   'Profesora de Biología y Ciencias Naturales', 'Universidad de Concepción', now() - interval '2 years', null),
  ('44444444-0000-4000-8000-000000000006', '11111111-0000-4000-8000-000000000006', 'andres-salinas', 'Andrés Salinas',
   'Profesor de Filosofía. Argumentación, ética y lectura de textos clásicos, en conversación y con ejemplos de hoy.',
   'verified', now() - interval '14 months', now() + interval '8 months', 24,
   '{online,at_provider}', '{}', 0, 'providencia', 'Calle Ficticia 000, oficina 00, Providencia (dirección ficticia)',
   'https://meet.google.com/opq-rstu-vwx', 6.6, 9,
   'Profesor de Filosofía', 'Universidad Alberto Hurtado', now() - interval '14 months', null),
  ('44444444-0000-4000-8000-000000000007', '11111111-0000-4000-8000-000000000007', 'javiera-morales', 'Javiera Morales',
   'Profesora de Matemática con magíster en Estadística. Álgebra lineal, probabilidades y estadística para universitarios.',
   'verified', now() - interval '6 months', now() + interval '9 months', 12,
   '{online}', '{}', 0, 'santiago', null, 'https://meet.google.com/yza-bcde-fgh', 6.8, 14,
   'Profesora de Matemática y Estadística, Magíster en Estadística', 'Pontificia Universidad Católica de Valparaíso',
   now() - interval '6 months', null),
  ('44444444-0000-4000-8000-000000000008', '11111111-0000-4000-8000-000000000008', 'benjamin-araya', 'Benjamín Araya',
   'Profesor de Informática. Python desde cero, lógica de programación y apoyo en ramos de universidad.',
   'verified', now() - interval '4 months', now() + interval '10 months', 24,
   '{online,at_client}', '{}', 40, 'providencia', null, 'https://meet.google.com/ijk-lmno-pqr', 3.8, 8,
   'Profesor de Educación Tecnológica e Informática', 'Universidad de La Frontera', now() - interval '4 months', null),
  ('44444444-0000-4000-8000-000000000009', '11111111-0000-4000-8000-000000000009', 'isidora-reyes', 'Isidora Reyes',
   'Educadora diferencial y profesora de básica. Matemática y Ciencias con material concreto, para niños con TEA, TDAH o dislexia.',
   'verified', now() - interval '9 months', now() + interval '7 months', 24,
   '{at_client}', '{nee}', 30, 'la-florida', null, null, 7.0, 19,
   'Profesora de Educación Diferencial', 'Universidad Católica Silva Henríquez', now() - interval '9 months', null),
  ('44444444-0000-4000-8000-000000000010', '11111111-0000-4000-8000-000000000010', 'constanza-lagos', 'Constanza Lagos',
   'Profesora de Química. Estequiometría, química orgánica y preparación de la PAES de Ciencias con ejercicios guiados.',
   'pending', null, null, 24,
   '{online,at_client}', '{}', 30, 'san-miguel', null, 'https://meet.google.com/stu-vwxy-zab', null, 0,
   'Profesora de Química y Ciencias Naturales', 'Universidad de Santiago de Chile', now() - interval '2 days', null),
  ('44444444-0000-4000-8000-000000000011', '11111111-0000-4000-8000-000000000011', 'felipe-castro', 'Felipe Castro',
   'Profesor de Inglés y Lenguaje. Preparación de exámenes internacionales y comprensión lectora para la PAES.',
   'pending', null, null, 24,
   '{online}', '{nee}', 0, 'penalolen', null, 'https://zoom.us/j/1111111111', null, 0,
   'Profesor de Inglés', 'Universidad Andrés Bello', now() - interval '5 hours', null),
  ('44444444-0000-4000-8000-000000000012', '11111111-0000-4000-8000-000000000012', 'rodrigo-pizarro', 'Rodrigo Pizarro',
   'Ayudo con Matemática de media y la PAES M1. Experiencia como ayudante de cátedra durante tres años.',
   'rejected', null, null, 24,
   '{online}', '{}', 0, null, null, null, null, 0,
   'Técnico en Administración', 'Instituto Profesional Ficticio', now() - interval '10 days',
   'El título no corresponde a pedagogía ni al área de Matemática. Si tienes otro título del área, súbelo y vuelve a enviar.'),
  ('44444444-0000-4000-8000-000000000013', '11111111-0000-4000-8000-000000000013', 'martina-vidal', 'Martina Vidal',
   null, 'unsubmitted', null, null, 24,
   '{online}', '{}', 0, null, null, null, null, 0,
   null, null, null, null);

update public.provider_terms set commission_pct = 24 where provider_id = '44444444-0000-4000-8000-000000000001';
update public.provider_terms set commission_pct = 18 where provider_id = '44444444-0000-4000-8000-000000000002';
update public.provider_terms set commission_pct = 15 where provider_id = '44444444-0000-4000-8000-000000000005';
update public.provider_terms set commission_pct = 22 where provider_id = '44444444-0000-4000-8000-000000000007';
update public.provider_terms set commission_pct = 25 where provider_id = '44444444-0000-4000-8000-000000000009';

insert into public.provider_subjects (provider_id, subject_code) values
  ('44444444-0000-4000-8000-000000000001', 'matematica'),
  ('44444444-0000-4000-8000-000000000002', 'lenguaje'),
  ('44444444-0000-4000-8000-000000000002', 'historia'),
  ('44444444-0000-4000-8000-000000000003', 'ingles'),
  ('44444444-0000-4000-8000-000000000004', 'fisica'),
  ('44444444-0000-4000-8000-000000000004', 'quimica'),
  ('44444444-0000-4000-8000-000000000004', 'calculo'),
  ('44444444-0000-4000-8000-000000000005', 'biologia'),
  ('44444444-0000-4000-8000-000000000005', 'ciencias'),
  ('44444444-0000-4000-8000-000000000006', 'filosofia'),
  ('44444444-0000-4000-8000-000000000007', 'algebra'),
  ('44444444-0000-4000-8000-000000000007', 'estadistica'),
  ('44444444-0000-4000-8000-000000000008', 'programacion'),
  ('44444444-0000-4000-8000-000000000009', 'matematica'),
  ('44444444-0000-4000-8000-000000000009', 'ciencias');

-- Lo que cada uno pidió al postular: aprobado lo de arriba; pendiente o rechazado lo demás.
insert into public.provider_subject_requests (provider_id, subject_code, status, requested_at, reviewed_at)
select provider_id, subject_code, 'approved', approved_at, approved_at from public.provider_subjects;
insert into public.provider_subject_requests (provider_id, subject_code, status, requested_at, reviewed_at) values
  ('44444444-0000-4000-8000-000000000010', 'quimica', 'pending', now() - interval '2 days', null),
  ('44444444-0000-4000-8000-000000000011', 'ingles', 'pending', now() - interval '5 hours', null),
  ('44444444-0000-4000-8000-000000000011', 'lenguaje', 'pending', now() - interval '5 hours', null),
  ('44444444-0000-4000-8000-000000000012', 'matematica', 'rejected', now() - interval '10 days', now() - interval '8 days');

-- Documentos de muestra (sin archivo real en Storage) para todos los que ya postularon.
insert into public.provider_documents (provider_id, kind, storage_path, file_name, uploaded_at)
select p.id, k, p.id || '/seed-' || k || '.pdf', 'seed-' || k || '.pdf', p.submitted_at - interval '1 hour'
from public.providers p, unnest(public.provider_document_kinds()) k
where p.submitted_at is not null;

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
   '{online}', '{60}', 1, true),
  ('55555555-0000-4000-8000-000000000007', '44444444-0000-4000-8000-000000000004', 'quimica', '{media,paes}',
   'Química para la PAES de Ciencias', 'Estequiometría, soluciones y química orgánica con ejercicios resueltos.',
   '{online}', '{60,90}', 2, true),
  ('55555555-0000-4000-8000-000000000008', '44444444-0000-4000-8000-000000000006', 'filosofia', '{media,paes,universidad}',
   'Filosofía: argumentación y ética', 'Lectura guiada, ensayo argumentativo y preparación de pruebas.',
   '{online,at_provider}', '{60,90}', 4, true),
  ('55555555-0000-4000-8000-000000000009', '44444444-0000-4000-8000-000000000007', 'algebra', '{universidad}',
   'Álgebra lineal', 'Matrices, espacios vectoriales y transformaciones, con guías de certamen.',
   '{online}', '{60,90,120}', 3, true),
  ('55555555-0000-4000-8000-000000000010', '44444444-0000-4000-8000-000000000007', 'estadistica', '{media,universidad}',
   'Estadística y probabilidades', 'Desde tablas y gráficos hasta inferencia, con R o Excel si lo necesitas.',
   '{online}', '{60,90}', 2, true),
  ('55555555-0000-4000-8000-000000000011', '44444444-0000-4000-8000-000000000008', 'programacion', '{basica,media,universidad}',
   'Programación con Python', 'Lógica, Python desde cero y proyectos chicos; apoyo en ramos de primer año.',
   '{online,at_client}', '{60,90,120}', 2, true),
  ('55555555-0000-4000-8000-000000000012', '44444444-0000-4000-8000-000000000009', 'matematica', '{basica}',
   'Matemática básica con material concreto', 'Números, fracciones y problemas con material que se toca; pausas activas.',
   '{at_client}', '{60,90}', 2, true);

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
  ('55555555-0000-4000-8000-000000000006', 'online', 1, 16000),
  ('55555555-0000-4000-8000-000000000007', 'online', 1, 17000),
  ('55555555-0000-4000-8000-000000000007', 'online', 2, 14000),
  ('55555555-0000-4000-8000-000000000008', 'online', 1, 16000),
  ('55555555-0000-4000-8000-000000000008', 'online', 3, 12000),
  ('55555555-0000-4000-8000-000000000008', 'in_person', 1, 19000),
  ('55555555-0000-4000-8000-000000000009', 'online', 1, 21000),
  ('55555555-0000-4000-8000-000000000009', 'online', 2, 17000),
  ('55555555-0000-4000-8000-000000000010', 'online', 1, 19000),
  ('55555555-0000-4000-8000-000000000011', 'online', 1, 18000),
  ('55555555-0000-4000-8000-000000000011', 'in_person', 1, 23000),
  ('55555555-0000-4000-8000-000000000012', 'in_person', 1, 21000),
  ('55555555-0000-4000-8000-000000000012', 'in_person', 2, 17000);

-- ── Horario y cobertura ────────────────────────────────────────────────────

insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time)
select p.id, d, '15:00', '21:00'
from public.providers p, generate_series(1, 5) d
where p.verification_status = 'verified' and p.slug not in ('javiera-morales', 'isidora-reyes');

insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time) values
  ('44444444-0000-4000-8000-000000000001', 6, '09:00', '14:00'),
  ('44444444-0000-4000-8000-000000000003', 6, '10:00', '13:00'),
  ('44444444-0000-4000-8000-000000000004', 6, '09:00', '18:00'),
  ('44444444-0000-4000-8000-000000000006', 6, '10:00', '14:00'),
  ('44444444-0000-4000-8000-000000000008', 6, '10:00', '16:00');

-- Javiera: mañanas y noches (trabaja de día). Isidora: tardes, después del colegio.
insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time)
select '44444444-0000-4000-8000-000000000007', d, t.s::time, t.e::time
from generate_series(1, 5) d, (values ('08:00', '11:00'), ('19:00', '22:00')) t(s, e);
insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time)
select '44444444-0000-4000-8000-000000000009', d, '14:00', '19:00'
from generate_series(1, 6) d;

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
  ('44444444-0000-4000-8000-000000000004', 'estacion-central'),
  ('44444444-0000-4000-8000-000000000008', 'providencia'),
  ('44444444-0000-4000-8000-000000000008', 'santiago'),
  ('44444444-0000-4000-8000-000000000008', 'nunoa'),
  ('44444444-0000-4000-8000-000000000009', 'la-florida'),
  ('44444444-0000-4000-8000-000000000009', 'puente-alto'),
  ('44444444-0000-4000-8000-000000000009', 'penalolen');

-- ── Alumnos ────────────────────────────────────────────────────────────────

insert into public.learners (id, account_id, full_name, level_code, needs_nee, nee_notes) values
  ('33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Tomás Pérez', 'media', true,
   'TDAH: le ayudan las pausas cortas cada 20 minutos.'),
  ('33333333-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'Sofía Pérez', 'basica', false, null),
  ('33333333-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000002', 'Ignacio Vera', 'universidad', false, null),
  ('33333333-0000-4000-8000-000000000004', '22222222-0000-4000-8000-000000000003', 'Agustín Henríquez', 'media', true,
   'Dislexia: lee mejor con letra grande y le sirve que le lean el enunciado en voz alta.'),
  ('33333333-0000-4000-8000-000000000005', '22222222-0000-4000-8000-000000000003', 'Emilia Henríquez', 'paes', false, null),
  ('33333333-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000004', 'Lucas Ortiz', 'basica', false, null);
