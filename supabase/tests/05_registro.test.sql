-- Registro por rol y verificación del profesor (Fase 2).
begin;

do $$
declare
  admin_user constant uuid := '99999999-0000-4000-8000-000000000001';
  carolina constant uuid := '22222222-0000-4000-8000-000000000001';
  ignacio constant uuid := '22222222-0000-4000-8000-000000000002';
  camila_user constant uuid := '11111111-0000-4000-8000-000000000001';
  constanza_user constant uuid := '11111111-0000-4000-8000-000000000010';
  constanza constant uuid := '44444444-0000-4000-8000-000000000010';
  felipe constant uuid := '44444444-0000-4000-8000-000000000011';
  camila constant uuid := '44444444-0000-4000-8000-000000000001';
  pid uuid;
  pr public.providers;
  n integer;
begin
  -- ── Cuentas de prueba: todas entran con correo
  perform tests.check('cada cuenta del seed tiene contraseña y identidad de correo',
    not exists (select 1 from auth.users u
                where u.email like '%@example.com'
                  and (u.encrypted_password is null or u.email_confirmed_at is null
                       or not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email'))));
  perform tests.check('el seed trae un admin, 13 profesores y 4 cuentas de clientes',
    (select count(*) from public.profiles where role = 'admin') = 1
    and (select count(*) from public.profiles where role = 'provider') = 13
    and (select count(*) from public.profiles where role = 'client') = 4);
  perform tests.check('hay al menos un profesor verificado por cada materia',
    (select count(distinct ps.subject_code) from public.provider_subjects ps
     join public.providers p on p.id = ps.provider_id where p.verification_status = 'verified') = 13);

  -- ── Perfil: el teléfono es chileno
  perform tests.act_as(carolina);
  perform tests.expect_error('un teléfono que no es celular chileno no entra',
    format($q$update public.profiles set phone = '12345' where id = %L$q$, carolina), 'violates check constraint');
  update public.profiles set phone = '+56987654321' where id = carolina;
  perform tests.check('la apoderada cambia su teléfono',
    (select phone from public.profiles where id = carolina) = '+56987654321');

  -- ── Un cliente se hace profesor
  perform tests.act_as(ignacio);
  perform tests.expect_error('sin nombre no hay ficha', $q$select public.become_provider('  ')$q$, 'Escribe tu nombre');
  pid := public.become_provider('Ignacio Vera');
  select * into pr from public.providers where id = pid;
  perform tests.check('become_provider crea la ficha sin verificar y con slug',
    pr.verification_status = 'unsubmitted' and pr.slug = 'ignacio-vera');
  perform tests.check('y la cuenta pasa a modo profesor', public.auth_role() = 'provider');
  perform tests.check('llamarla de nuevo no crea otra ficha', public.become_provider('Otro nombre') = pid);

  perform tests.expect_error('no envía sin título', $q$select public.submit_provider_application('{fisica}')$q$,
    'Falta tu título');
  update public.providers
  set degree_title = 'Profesor de Física y Matemática', degree_institution = 'Universidad de Prueba',
      bio = 'Hago clases de física con experimentos simples y ejercicios tipo PAES.',
      modalities = '{online,at_client}'
  where id = pid;
  perform tests.expect_error('presencial sin comuna no se envía', $q$select public.submit_provider_application('{fisica}')$q$,
    'Elige tu comuna');
  update public.providers set home_area_code = 'santiago' where id = pid;
  perform tests.expect_error('sin materias no se envía', $q$select public.submit_provider_application('{}')$q$,
    'al menos una materia');
  perform tests.expect_error('sin documentos no se envía', $q$select public.submit_provider_application('{fisica}')$q$,
    'Faltan documentos');
  perform tests.expect_error('el profesor no se escribe la nota de revisión',
    format($q$update public.providers set review_note = 'todo ok' where id = %L$q$, pid), 'solo por su función');
  perform tests.expect_error('el profesor no se marca como enviado',
    format($q$update public.providers set submitted_at = now() where id = %L$q$, pid), 'solo por su función');

  -- Documentos: solo en su carpeta
  perform tests.expect_error('no registra un documento en la carpeta de otro',
    format($q$insert into public.provider_documents (provider_id, kind, storage_path, file_name)
             values (%L, 'degree', %L, 'x.pdf')$q$, pid, constanza || '/x.pdf'), 'violates check constraint');
  perform tests.expect_error('no registra documentos a nombre de otro profesor',
    format($q$insert into public.provider_documents (provider_id, kind, storage_path, file_name)
             values (%L, 'degree', %L, 'x.pdf')$q$, constanza, constanza || '/y.pdf'), 'row-level security');
  perform tests.expect_error('no sube archivos a la carpeta de otro',
    format($q$insert into storage.objects (bucket_id, name) values ('provider-documents', %L)$q$, constanza || '/z.pdf'),
    'row-level security');
  insert into storage.objects (bucket_id, name) values ('provider-documents', pid || '/titulo.pdf');
  insert into public.provider_documents (provider_id, kind, storage_path, file_name)
  select pid, k, pid || '/' || k || '.pdf', k || '.pdf' from unnest(public.provider_document_kinds()) k;
  perform tests.check('el profesor ve sus cuatro documentos', (select count(*) from public.provider_documents) = 4);
  perform tests.check('y su archivo en Storage', (select count(*) from storage.objects) = 1);

  perform tests.expect_error('una materia inventada no entra', $q$select public.submit_provider_application('{magia}')$q$,
    'no existe');
  perform public.submit_provider_application('{fisica,matematica}');
  select * into pr from public.providers where id = pid;
  perform tests.check('enviada: queda en revisión con fecha', pr.verification_status = 'pending' and pr.submitted_at is not null);
  perform tests.check('con sus dos materias pedidas',
    (select count(*) from public.provider_subject_requests where provider_id = pid and status = 'pending') = 2);
  perform tests.expect_error('en revisión no se envía de nuevo', $q$select public.submit_provider_application('{fisica}')$q$,
    'ya está en revisión');
  perform tests.expect_error('en revisión no se cambian los documentos',
    format($q$insert into public.provider_documents (provider_id, kind, storage_path, file_name)
             values (%L, 'degree', %L, 'otro.pdf')$q$, pid, pid || '/otro.pdf'), 'row-level security');
  perform tests.expect_error('un profesor no se revisa a sí mismo',
    format($q$select public.admin_review_provider(%L, 'verify', '{fisica}', 12)$q$, pid), 'No tienes permiso');

  -- ── Privacidad de los documentos
  perform tests.act_as(carolina);
  perform tests.check('una apoderada no ve documentos de profesores', (select count(*) from public.provider_documents) = 0);
  perform tests.check('ni archivos del bucket', (select count(*) from storage.objects) = 0);
  perform tests.check('ni el registro del equipo', (select count(*) from public.admin_actions) = 0);
  perform tests.expect_error('una apoderada no revisa profesores',
    format($q$select public.admin_review_provider(%L, 'verify', '{quimica}', 12)$q$, constanza), 'No tienes permiso');
  perform tests.act_as(camila_user);
  perform tests.check('una profesora no ve documentos de otros',
    not exists (select 1 from public.provider_documents where provider_id <> camila));
  perform tests.check('ni las materias que otros pidieron',
    not exists (select 1 from public.provider_subject_requests where provider_id <> camila));

  -- ── El equipo revisa
  perform tests.act_as(admin_user);
  perform tests.check('el admin tiene el permiso de verificar', public.admin_can('verify_providers'));
  perform tests.check('el admin ve los documentos de todos', (select count(*) from public.provider_documents) > 4);
  perform tests.check('y lee los archivos del bucket', (select count(*) from storage.objects) = 1);
  perform tests.expect_error('el admin no se hace profesor', $q$select public.become_provider('Admin')$q$, 'equipo');
  perform tests.expect_error('no aprueba una materia que no pidió',
    format($q$select public.admin_review_provider(%L, 'verify', '{historia}', 12)$q$, constanza), 'pidió');
  perform tests.expect_error('no verifica sin vigencia de certificados',
    format($q$select public.admin_review_provider(%L, 'verify', '{quimica}')$q$, constanza), 'meses');
  perform tests.expect_error('no rechaza sin motivo',
    format($q$select public.admin_review_provider(%L, 'reject', '{}', null, '  ')$q$, felipe), 'motivo');
  perform tests.expect_error('no suspende a alguien en revisión',
    format($q$select public.admin_review_provider(%L, 'suspend', '{}', null, 'x')$q$, felipe), 'verificado');

  perform public.admin_review_provider(constanza, 'verify', '{quimica}', 6);
  select * into pr from public.providers where id = constanza;
  perform tests.check('verificada, con fecha y certificados por 6 meses',
    pr.verification_status = 'verified' and pr.verified_at is not null
    and pr.credentials_valid_until between now() + interval '5 months' and now() + interval '7 months');
  perform tests.check('con su materia aprobada',
    exists (select 1 from public.provider_subjects where provider_id = constanza and subject_code = 'quimica'));

  perform public.admin_review_provider(pid, 'verify', '{fisica}', 12);
  perform tests.check('aprobar solo una materia rechaza la otra',
    (select status from public.provider_subject_requests where provider_id = pid and subject_code = 'matematica') = 'rejected');

  perform public.admin_review_provider(felipe, 'reject', '{}', null, 'El certificado de antecedentes está vencido.');
  perform public.admin_review_provider(camila, 'suspend', '{}', null, 'Reclamo en revisión.');
  perform tests.check('cada decisión queda registrada con su autor',
    (select count(*) from public.admin_actions where admin_id = admin_user) = 4);

  -- ── El profesor ve el resultado
  perform tests.act_as('11111111-0000-4000-8000-000000000011');
  select * into pr from public.providers where id = felipe;
  perform tests.check('el profesor rechazado lee el motivo',
    pr.verification_status = 'rejected' and pr.review_note like 'El certificado%');
  insert into public.provider_documents (provider_id, kind, storage_path, file_name)
  values (felipe, 'antecedentes', felipe || '/antecedentes-2.pdf', 'antecedentes-2.pdf');
  perform public.submit_provider_application('{ingles}');
  perform tests.check('rechazado, corrige y vuelve a enviar',
    (select verification_status from public.providers where id = felipe) = 'pending');

  perform tests.act_as(constanza_user);
  perform tests.check('la profesora verificada ya no sube documentos por su cuenta',
    not exists (select 1 from public.providers where id = constanza and verification_status in ('unsubmitted', 'rejected')));

  -- ── Admin sin permiso de verificación
  perform tests.act_as_system();
  update public.profiles set role = 'admin' where id = carolina;
  perform tests.act_as(carolina);
  perform tests.expect_error('un admin sin el permiso no verifica',
    format($q$select public.admin_review_provider(%L, 'verify', '{ingles}', 12)$q$, felipe), 'No tienes permiso');
  perform tests.check('y no ve documentos', (select count(*) from public.provider_documents) = 0);

  -- ── Foto del profesor (carpeta propia, bucket público)
  perform tests.act_as(camila_user);
  insert into storage.objects (bucket_id, name) values ('provider-photos', camila || '/foto.webp');
  update public.providers set photo_path = camila || '/foto.webp' where id = camila;
  perform tests.check('la profesora guarda la ruta de su foto',
    (select photo_path from public.providers where id = camila) = camila || '/foto.webp');
  perform tests.expect_error('no apunta su foto a la carpeta de otro',
    format($q$update public.providers set photo_path = %L where id = %L$q$, felipe || '/x.webp', camila),
    'violates check constraint');
  perform tests.expect_error('no sube fotos a la carpeta de otro',
    format($q$insert into storage.objects (bucket_id, name) values ('provider-photos', %L)$q$, felipe || '/x.webp'),
    'row-level security');
  perform tests.act_as(null);
  perform tests.check('la búsqueda pública entrega la ruta de la foto',
    (select photo_path from public.featured_offerings(24) where provider_slug = 'isidora-reyes') is null);
end
$$;

rollback;
