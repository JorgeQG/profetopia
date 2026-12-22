-- Búsqueda y catálogo: qué ve un visitante y qué clases calzan con la solicitud.
begin;

do $$
declare
  t timestamptz := tests.next_local(2, '16:00'); -- martes 16:00, al menos 3 días adelante
  n integer;
  r record;
begin
  perform tests.act_as(null); -- visitante sin cuenta

  perform tests.check('anon lee las 13 materias', (select count(*) from public.subjects) = 13);
  perform tests.check('anon lee los 4 niveles', (select count(*) from public.levels) = 4);
  perform tests.check('anon lee las 52 comunas de la RM', (select count(*) from public.areas) = 52);
  perform tests.expect_error('anon no lee la tabla de profesores', $q$select 1 from public.providers$q$, 'permission denied');
  perform tests.expect_error('anon no lee la tabla de clases', $q$select 1 from public.offerings$q$, 'permission denied');
  perform tests.expect_error('anon no lee alumnos', $q$select 1 from public.learners$q$, 'permission denied');
  perform tests.expect_error('anon no lee cotizaciones', $q$select 1 from public.quotes$q$, 'permission denied');

  -- Matemática online, media, 1 alumno, 60 min → Camila a $18.000
  select * into r from public.search_offerings('matematica', 'media', 'online', null, t, 60, 1, false);
  perform tests.check('matemática online encuentra a Camila', r.provider_slug = 'camila-rojas');
  perform tests.check('precio online 60 min = $18.000', r.subtotal_clp = 18000);
  perform tests.check('la búsqueda informa experiencia NEE', r.nee_experience);

  -- Grupo de 2, 90 min: tramo de 2 alumnos ($15.000 por alumno-hora)
  select * into r from public.search_offerings('matematica', 'paes', 'online', null, t, 90, 2, false);
  perform tests.check('grupo de 2 por 90 min = $45.000', r.subtotal_clp = 45000);

  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null, t, 60, 4, false);
  perform tests.check('más alumnos que el máximo de la clase: no aparece', n = 0);

  select count(*) into n from public.search_offerings('matematica', 'basica', 'online', null, t, 60, 1, false);
  perform tests.check('nivel que la clase no cubre: no aparece', n = 0);

  select count(*) into n from public.search_offerings('lenguaje', 'media', 'online', null, t, 120, 1, false);
  perform tests.check('duración no permitida: no aparece', n = 0);

  -- A domicilio: solo en las comunas que cubre, con el valor presencial
  select * into r from public.search_offerings('matematica', 'media', 'at_client', 'nunoa', t, 60, 1, false);
  perform tests.check('a domicilio en Ñuñoa: Camila a $22.000', r.provider_slug = 'camila-rojas' and r.subtotal_clp = 22000);
  select count(*) into n from public.search_offerings('matematica', 'media', 'at_client', 'maipu', t, 60, 1, false);
  perform tests.check('a domicilio fuera de su cobertura: no aparece', n = 0);

  -- Donde el profe: solo quien declara espacio
  select count(*) into n from public.search_offerings('lenguaje', 'media', 'at_provider', 'nunoa', t, 60, 1, false);
  perform tests.check('donde el profe: Matías aparece', n = 1);
  select count(*) into n from public.search_offerings('matematica', 'media', 'at_provider', 'nunoa', t, 60, 1, false);
  perform tests.check('donde el profe: Camila no ofrece esa modalidad', n = 0);

  -- NEE: solo profesores con esa experiencia
  select count(*) into n from public.search_offerings('fisica', 'media', 'online', null, t, 60, 1, false);
  perform tests.check('física sin NEE: Diego aparece', n = 1);
  select count(*) into n from public.search_offerings('fisica', 'media', 'online', null, t, 60, 1, true);
  perform tests.check('física con NEE: Diego no tiene esa experiencia', n = 0);
  select count(*) into n from public.search_offerings('ingles', 'media', 'at_client', 'las-condes', t, 60, 1, true);
  perform tests.check('inglés a domicilio con NEE: Valentina aparece', n = 1);

  -- Fuera del horario semanal
  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null,
    tests.next_local(2, '22:00'), 60, 1, false);
  perform tests.check('fuera del horario: no aparece', n = 0);
  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null,
    tests.next_local(2, '20:30'), 60, 1, false);
  perform tests.check('una clase que termina después del horario: no aparece', n = 0);

  -- Anticipación mínima y horizonte (horario de todo el día para aislar la regla)
  perform tests.act_as_system();
  insert into public.provider_weekly_availability (provider_id, weekday, start_time, end_time)
  select '44444444-0000-4000-8000-000000000001', d, '00:00', '23:59' from generate_series(1, 7) d;
  update public.providers set min_notice_hours = 72 where slug = 'camila-rojas';
  perform tests.act_as(null);
  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null,
    tests.local_at(1, '12:00'), 60, 1, false);
  perform tests.check('dentro de la anticipación mínima: no aparece', n = 0);
  perform tests.act_as_system();
  update public.providers set min_notice_hours = 2 where slug = 'camila-rojas';
  perform tests.act_as(null);
  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null,
    tests.local_at(1, '12:00'), 60, 1, false);
  perform tests.check('con 2 h de anticipación mínima: aparece', n = 1);
  select count(*) into n from public.search_offerings('matematica', 'media', 'online', null,
    tests.local_at(100, '12:00'), 60, 1, false);
  perform tests.check('más allá de 90 días: no aparece', n = 0);

  -- Verificación y certificados
  perform tests.act_as_system();
  update public.providers set verification_status = 'suspended' where slug = 'valentina-soto';
  update public.providers set credentials_valid_until = now() - interval '1 day' where slug = 'matias-fuentes';
  perform tests.act_as(null);
  select count(*) into n from public.search_offerings('ingles', 'media', 'online', null, t, 60, 1, false);
  perform tests.check('profesora suspendida: no aparece', n = 0);
  select count(*) into n from public.search_offerings('lenguaje', 'media', 'online', null, t, 60, 1, false);
  perform tests.check('certificados vencidos: no aparece', n = 0);

  -- Sin el tramo de la modalidad, la clase no se ofrece
  perform tests.act_as_system();
  delete from public.offering_price_tiers
  where offering_id = '55555555-0000-4000-8000-000000000005' and modality_group = 'in_person';
  perform tests.act_as(null);
  select count(*) into n from public.search_offerings('fisica', 'media', 'at_client', 'maipu', t, 60, 1, false);
  perform tests.check('sin tramo presencial: no aparece a domicilio', n = 0);

  -- ── Destacadas del inicio: solo lo público y solo lo que se puede reservar
  perform tests.act_as(null);
  perform tests.check('anon ve clases destacadas', (select count(*) from public.featured_offerings(6)) = 6);
  perform tests.check('el límite tiene techo', (select count(*) from public.featured_offerings(1000)) <= 24);
  perform tests.check('el precio de las destacadas es el de 1 alumno, el menor entre modalidades',
    (select from_per_hour_clp from public.featured_offerings(24) where provider_slug = 'camila-rojas') = 18000);
  perform tests.act_as_system();
  update public.providers set verification_status = 'suspended' where slug = 'camila-rojas';
  perform tests.act_as(null);
  perform tests.check('un profe suspendido no aparece en destacadas',
    not exists (select 1 from public.featured_offerings(24) where provider_slug = 'camila-rojas'));
  perform tests.check('profes en revisión tampoco',
    not exists (select 1 from public.featured_offerings(24) where provider_slug in ('constanza-lagos', 'felipe-castro')));
  perform tests.act_as_system();

  -- ── Notas de 1 a 7
  perform tests.expect_error('una nota sobre 7 no entra',
    $q$update public.providers set rating_avg = 7.5 where slug = 'diego-munoz'$q$, 'violates check constraint');
  perform tests.expect_error('una nota bajo 1 no entra',
    $q$update public.providers set rating_avg = 0.9 where slug = 'diego-munoz'$q$, 'violates check constraint');
  perform tests.check('sin reseñas cuenta como 5,5',
    public.listing_score(null, 0, 20) = public.listing_score(5.5, 3, 20));
  perform tests.check('un 6,9 va antes que un 4,9 aunque puje menos',
    public.listing_score(6.9, 40, 15) > public.listing_score(4.9, 40, 30));

  -- ── Grupos de hasta 5 alumnos
  perform tests.check('el tope de alumnos es 5', public.party_size_limit() = 5);
  update public.offerings set max_party_size = 5 where id = '55555555-0000-4000-8000-000000000001';
  perform tests.check('una clase acepta 5 alumnos', exists (select 1 from public.offerings
    where id = '55555555-0000-4000-8000-000000000001' and max_party_size = 5));
  perform tests.expect_error('6 alumnos no entran',
    $q$update public.offerings set max_party_size = 6 where id = '55555555-0000-4000-8000-000000000001'$q$, 'violates check constraint');
end
$$;

rollback;
