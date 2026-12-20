-- 20261220120000_core.sql — núcleo de Profetopía.
--
-- Adaptado del núcleo de la receta Eatopía según la ficha aprobada el 2026-12-20
-- (docs/ficha-del-nicho.md, docs/modelo-de-datos.md):
--   · modalidad por reserva: online / a domicilio (at_client) / en el espacio del profesor (at_provider)
--   · sin traslado aparte; margen de traslado que aparta la agenda en clases a domicilio
--   · precio por alumno-hora con tramos por número de alumnos (1–4) y por grupo de modalidad
--   · cuentas que pagan + perfiles de alumno (learners), con NEE como dato sensible
--   · profesores titulados: materias aprobadas por el equipo y certificados vigentes
--   · programa de lanzamiento: 7% en las 3 primeras clases durante 3 meses
--
-- Constantes y fórmulas tienen su espejo en packages/shared; sql-parity.test.ts compara.
-- Migración inmutable: una vez aplicada, se corrige con otra nueva.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- Una función nueva nace cerrada: nadie la ejecuta sin su grant.
-- Sin "in schema": con "in schema" no le quita EXECUTE a PUBLIC.
alter default privileges revoke execute on functions from public;
-- Supabase además concede EXECUTE a anon/authenticated por defecto en public.
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- ── Constantes (espejo: packages/shared/src/pricing.ts y catalog.ts) ──────

create function public.app_tz() returns text
language sql immutable as $$ select 'America/Santiago' $$;

-- IVA en puntos base. 1900 = 19%: SUPUESTO hasta confirmarlo con el contador
-- (si las clases están exentas, una migración nueva lo deja en 0).
create function public.vat_bp() returns integer
language sql immutable as $$ select 1900 $$;

create function public.checkout_hold_minutes() returns integer
language sql immutable as $$ select 30 $$;

create function public.quote_ttl_days() returns integer
language sql immutable as $$ select 7 $$;

-- Plazo del profesor para acusar recibo: 12 h desde el pago o el inicio, lo que ocurra primero.
create function public.ack_window_hours() returns integer
language sql immutable as $$ select 12 $$;

create function public.booking_horizon_days() returns integer
language sql immutable as $$ select 90 $$;

-- Cancelación del cliente con reembolso: más de 48 h antes (se usa desde la Fase 5).
create function public.free_cancellation_hours() returns integer
language sql immutable as $$ select 48 $$;

create function public.launch_commission_pct() returns integer
language sql immutable as $$ select 7 $$;

create function public.launch_program_bookings() returns integer
language sql immutable as $$ select 3 $$;

create function public.launch_program_months() returns integer
language sql immutable as $$ select 3 $$;

create function public.party_size_limit() returns integer
language sql immutable as $$ select 4 $$;

create function public.modality_codes() returns text[]
language sql immutable as $$ select array['online', 'at_client', 'at_provider'] $$;

create function public.provider_feature_codes() returns text[]
language sql immutable as $$ select array['nee'] $$;

create function public.allowed_durations() returns integer[]
language sql immutable as $$ select array[60, 90, 120] $$;

-- online → 'online'; a domicilio o donde el profe → 'in_person' (un solo valor presencial).
create function public.modality_group(p_modality text) returns text
language sql immutable as $$
  select case when p_modality = 'online' then 'online' else 'in_person' end
$$;

create function public.local_ts(ts timestamptz) returns timestamp
language sql stable as $$ select ts at time zone public.app_tz() $$;

-- ── Dinero (espejo: pricing.ts) ───────────────────────────────────────────

create function public.div_round_half_up(n bigint, d bigint) returns bigint
language sql immutable as $$ select (2 * n + d) / (2 * d) $$;

create function public.net_of_vat_clp(total_clp integer) returns integer
language sql immutable as $$
  select public.div_round_half_up(total_clp::bigint * 10000, 10000 + public.vat_bp())::integer
$$;

create function public.commission_of_clp(net_clp integer, commission_pct integer) returns integer
language sql immutable as $$
  select public.div_round_half_up(net_clp::bigint * commission_pct, 100)::integer
$$;

-- Valor por alumno-hora × alumnos × minutos / 60, redondeo entero mitad arriba.
create function public.lesson_subtotal_clp(per_learner_hour_clp integer, party_size integer, duration_min integer) returns integer
language sql immutable as $$
  select public.div_round_half_up(per_learner_hour_clp::bigint * party_size * duration_min, 60)::integer
$$;

create function public.listing_score(rating_avg numeric, rating_count integer, bid_pct integer) returns numeric
language sql immutable as $$
  select 0.65 * least(1, greatest(0, ((case when rating_count > 0 and rating_avg is not null then rating_avg else 4 end) - 3) / 2.0))
       + 0.35 * least(1, greatest(0, (bid_pct - 15) / 15.0))
$$;

-- El horario que aparta una clase: con margen de traslado antes y después si es a domicilio.
create function public.booking_blocked_range(
  p_starts_at timestamptz, p_duration_min integer, p_modality text, p_buffer_min integer
) returns tstzrange
language sql immutable as $$
  select tstzrange(
    p_starts_at - make_interval(mins => case when p_modality = 'at_client' then p_buffer_min else 0 end),
    p_starts_at + make_interval(mins => p_duration_min
      + case when p_modality = 'at_client' then p_buffer_min else 0 end))
$$;

-- ── Catálogos cerrados (materias y niveles con espejo en catalog.ts) ─────

create table public.subjects (
  code text primary key check (code ~ '^[a-z]+(-[a-z]+)*$'),
  name text not null,
  sort smallint not null
);

insert into public.subjects (code, name, sort) values
  ('matematica', 'Matemática', 1),
  ('lenguaje', 'Lenguaje y Comunicación', 2),
  ('ingles', 'Inglés', 3),
  ('historia', 'Historia y Ciencias Sociales', 4),
  ('ciencias', 'Ciencias Naturales', 5),
  ('biologia', 'Biología', 6),
  ('fisica', 'Física', 7),
  ('quimica', 'Química', 8),
  ('filosofia', 'Filosofía', 9),
  ('calculo', 'Cálculo', 10),
  ('algebra', 'Álgebra', 11),
  ('estadistica', 'Estadística', 12),
  ('programacion', 'Programación', 13);

create table public.levels (
  code text primary key,
  name text not null,
  sort smallint not null
);

insert into public.levels (code, name, sort) values
  ('basica', 'Educación básica', 1),
  ('media', 'Educación media', 2),
  ('paes', 'PAES', 3),
  ('universidad', 'Universidad', 4);

-- Comunas de la Región Metropolitana (ciudad de partida). Otras regiones: migración nueva.
create table public.areas (
  code text primary key check (code ~ '^[a-z]+(-[a-z]+)*$'),
  name text not null,
  region text not null default 'RM'
);

insert into public.areas (code, name) values
  ('santiago', 'Santiago'), ('cerrillos', 'Cerrillos'), ('cerro-navia', 'Cerro Navia'),
  ('conchali', 'Conchalí'), ('el-bosque', 'El Bosque'), ('estacion-central', 'Estación Central'),
  ('huechuraba', 'Huechuraba'), ('independencia', 'Independencia'), ('la-cisterna', 'La Cisterna'),
  ('la-florida', 'La Florida'), ('la-granja', 'La Granja'), ('la-pintana', 'La Pintana'),
  ('la-reina', 'La Reina'), ('las-condes', 'Las Condes'), ('lo-barnechea', 'Lo Barnechea'),
  ('lo-espejo', 'Lo Espejo'), ('lo-prado', 'Lo Prado'), ('macul', 'Macul'), ('maipu', 'Maipú'),
  ('nunoa', 'Ñuñoa'), ('pedro-aguirre-cerda', 'Pedro Aguirre Cerda'), ('penalolen', 'Peñalolén'),
  ('providencia', 'Providencia'), ('pudahuel', 'Pudahuel'), ('quilicura', 'Quilicura'),
  ('quinta-normal', 'Quinta Normal'), ('recoleta', 'Recoleta'), ('renca', 'Renca'),
  ('san-joaquin', 'San Joaquín'), ('san-miguel', 'San Miguel'), ('san-ramon', 'San Ramón'),
  ('vitacura', 'Vitacura'), ('puente-alto', 'Puente Alto'), ('pirque', 'Pirque'),
  ('san-jose-de-maipo', 'San José de Maipo'), ('colina', 'Colina'), ('lampa', 'Lampa'),
  ('tiltil', 'Tiltil'), ('san-bernardo', 'San Bernardo'), ('buin', 'Buin'),
  ('calera-de-tango', 'Calera de Tango'), ('paine', 'Paine'), ('melipilla', 'Melipilla'),
  ('alhue', 'Alhué'), ('curacavi', 'Curacaví'), ('maria-pinto', 'María Pinto'),
  ('san-pedro', 'San Pedro'), ('talagante', 'Talagante'), ('el-monte', 'El Monte'),
  ('isla-de-maipo', 'Isla de Maipo'), ('padre-hurtado', 'Padre Hurtado'), ('penaflor', 'Peñaflor');

alter table public.subjects enable row level security;
alter table public.levels enable row level security;
alter table public.areas enable row level security;
revoke all on public.subjects, public.levels, public.areas from anon, authenticated;
grant select on public.subjects, public.levels, public.areas to anon, authenticated;
create policy subjects_read on public.subjects for select to anon, authenticated using (true);
create policy levels_read on public.levels for select to anon, authenticated using (true);
create policy areas_read on public.areas for select to anon, authenticated using (true);

-- ── Plataforma: fechas (apertura) ─────────────────────────────────────────

create table public.platform_schedule (
  key text primary key check (key in ('opening_at')),
  value timestamptz not null
);

-- RLS sin políticas: solo migraciones y funciones.
alter table public.platform_schedule enable row level security;
revoke all on public.platform_schedule from anon, authenticated;

create function public.platform_opening_at() returns timestamptz
language sql stable security definer set search_path = public as $$
  select value from public.platform_schedule where key = 'opening_at'
$$;

-- ── Perfiles y rol ────────────────────────────────────────────────────────

create type public.app_role as enum ('client', 'provider', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'client',
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- RLS decide qué filas; los privilegios de columna, qué campos.
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'avatar_url');
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- SECURITY DEFINER: evita la recursión de una política de profiles que lee profiles.
create function public.auth_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() = 'admin', false)
$$;

-- Flag transaccional que solo levantan funciones de este esquema.
create function public.is_system_context() returns boolean
language sql stable as $$
  select coalesce(current_setting('app.system_context', true), '') = 'on'
$$;

-- Quién puede saltarse los guards. NUNCA "auth.uid() is null": también es cierto para anon.
create function public.is_trusted_writer() returns boolean
language sql stable security definer set search_path = public as $$
  select nullif(current_setting('request.jwt.claims', true), '') is null -- sin petición: pg_cron, seed, migraciones
      or auth.role() = 'service_role'
      or public.is_admin()
      or public.is_system_context()
$$;

create policy profiles_read on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ── Alumnos (perfiles a cargo de una cuenta) ──────────────────────────────

create table public.learners (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  level_code text not null references public.levels (code),
  needs_nee boolean not null default false,
  -- Dato sensible (salud). Lo lee la cuenta dueña; el profesor solo por get_booking_learners().
  nee_notes text check (char_length(nee_notes) <= 1000),
  created_at timestamptz not null default now()
);

create index learners_account_idx on public.learners (account_id);

alter table public.learners enable row level security;
revoke all on public.learners from anon, authenticated;
grant select, insert, update, delete on public.learners to authenticated;
create policy learners_own on public.learners
  for all to authenticated
  using (account_id = auth.uid())
  with check (account_id = auth.uid());
-- Fase 6: pasar a admin_can('support').
create policy learners_admin_read on public.learners
  for select to authenticated using (public.is_admin());

-- ── Profesores ────────────────────────────────────────────────────────────

create table public.providers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null check (char_length(display_name) between 3 and 60),
  bio text check (char_length(bio) <= 2000),
  verification_status text not null default 'unsubmitted'
    check (verification_status in ('unsubmitted', 'pending', 'verified', 'rejected', 'suspended')),
  verified_at timestamptz,
  -- Vence el primero de los certificados (inhabilidades, antecedentes). Lo fija el equipo.
  credentials_valid_until timestamptz,
  min_notice_hours integer not null default 24 check (min_notice_hours between 2 and 72),
  accepting_bookings boolean not null default true,
  modalities text[] not null default '{}' check (modalities <@ public.modality_codes()),
  features text[] not null default '{}' check (features <@ public.provider_feature_codes()),
  travel_buffer_min integer not null default 30 check (travel_buffer_min between 0 and 120),
  -- Comuna del espacio del profesor (pública). La dirección exacta es privada.
  home_area_code text references public.areas (code),
  space_address text check (char_length(space_address) <= 200),
  video_link text check (video_link ~ '^https://'),
  rating_avg numeric(3, 2),
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);

create function public.current_provider_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.providers where profile_id = auth.uid()
$$;

create table public.provider_terms (
  provider_id uuid primary key references public.providers (id) on delete cascade,
  -- La puja: el profesor la elige y ordena el catálogo.
  commission_pct smallint not null default 20 check (commission_pct between 15 and 30),
  -- Recargo por penalización: solo la plataforma lo escribe, vence solo.
  penalty_surcharge_pct smallint not null default 0 check (penalty_surcharge_pct between 0 and 10),
  penalty_surcharge_until timestamptz
);

-- Materias que el equipo aprobó según el título del profesor.
create table public.provider_subjects (
  provider_id uuid not null references public.providers (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  approved_at timestamptz not null default now(),
  primary key (provider_id, subject_code)
);

create function public.guard_providers() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'unsubmitted';
    new.verified_at := null;
    new.credentials_valid_until := null;
    new.rating_avg := null;
    new.rating_count := 0;
  elsif new.verification_status is distinct from old.verification_status
     or new.verified_at is distinct from old.verified_at
     or new.credentials_valid_until is distinct from old.credentials_valid_until
     or new.rating_avg is distinct from old.rating_avg
     or new.rating_count is distinct from old.rating_count
     or new.profile_id is distinct from old.profile_id then
    raise exception 'Ese dato cambia solo por su función';
  end if;
  return new;
end
$$;

create trigger providers_guard
  before insert or update on public.providers
  for each row execute function public.guard_providers();

create function public.create_provider_terms() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.provider_terms (provider_id) values (new.id);
  return new;
end
$$;

create trigger providers_create_terms
  after insert on public.providers
  for each row execute function public.create_provider_terms();

alter table public.providers enable row level security;
revoke all on public.providers from anon, authenticated;
grant select, insert, update on public.providers to authenticated;
create policy providers_read_own on public.providers
  for select to authenticated using (profile_id = auth.uid() or public.is_admin());
create policy providers_insert_own on public.providers
  for insert to authenticated with check (profile_id = auth.uid());
create policy providers_update_own on public.providers
  for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

alter table public.provider_terms enable row level security;
revoke all on public.provider_terms from anon, authenticated;
grant select on public.provider_terms to authenticated;
grant update (commission_pct) on public.provider_terms to authenticated;
create policy provider_terms_read on public.provider_terms
  for select to authenticated using (provider_id = public.current_provider_id() or public.is_admin());
create policy provider_terms_update_own on public.provider_terms
  for update to authenticated using (provider_id = public.current_provider_id())
  with check (provider_id = public.current_provider_id());

-- Solo lectura por la API: la aprobación es del equipo (Fase 6, por función).
alter table public.provider_subjects enable row level security;
revoke all on public.provider_subjects from anon, authenticated;
grant select on public.provider_subjects to authenticated;
create policy provider_subjects_read on public.provider_subjects
  for select to authenticated using (provider_id = public.current_provider_id() or public.is_admin());

-- ── Clases, tramos, horario y cobertura ───────────────────────────────────

create table public.offerings (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  levels text[] not null check (cardinality(levels) > 0),
  title text not null check (char_length(title) between 3 and 80),
  description text check (char_length(description) <= 2000),
  modalities text[] not null check (cardinality(modalities) > 0 and modalities <@ public.modality_codes()),
  durations integer[] not null default '{60,90,120}'
    check (cardinality(durations) > 0 and durations <@ public.allowed_durations()),
  max_party_size integer not null default 1 check (max_party_size between 1 and public.party_size_limit()),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create index offerings_subject_idx on public.offerings (subject_code) where published;

create function public.validate_offering() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from unnest(new.levels) l where l not in (select code from public.levels)) then
    raise exception 'Nivel desconocido';
  end if;
  if not exists (select 1 from public.provider_subjects
                 where provider_id = new.provider_id and subject_code = new.subject_code) then
    raise exception 'Esa materia no está aprobada para tu perfil';
  end if;
  return new;
end
$$;

create trigger offerings_validate
  before insert or update on public.offerings
  for each row execute function public.validate_offering();

-- Valor por alumno-hora desde N alumnos. Debe existir el tramo de 1 alumno en
-- cada grupo de modalidad que la clase ofrece; si falta, la clase no se ofrece.
create table public.offering_price_tiers (
  offering_id uuid not null references public.offerings (id) on delete cascade,
  modality_group text not null check (modality_group in ('online', 'in_person')),
  min_party integer not null check (min_party between 1 and public.party_size_limit()),
  per_learner_hour_clp integer not null check (per_learner_hour_clp between 1000 and 500000),
  primary key (offering_id, modality_group, min_party)
);

create table public.provider_weekly_availability (
  provider_id uuid not null references public.providers (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = lunes
  start_time time not null,
  end_time time not null,
  primary key (provider_id, weekday, start_time),
  check (end_time > start_time)
);

-- Comunas a las que el profesor va a domicilio (sin cargo de traslado).
create table public.provider_coverage (
  provider_id uuid not null references public.providers (id) on delete cascade,
  area_code text not null references public.areas (code),
  primary key (provider_id, area_code)
);

alter table public.offerings enable row level security;
alter table public.offering_price_tiers enable row level security;
alter table public.provider_weekly_availability enable row level security;
alter table public.provider_coverage enable row level security;
revoke all on public.offerings, public.offering_price_tiers, public.provider_weekly_availability,
  public.provider_coverage from anon, authenticated;
grant select, insert, update, delete on public.offerings, public.offering_price_tiers,
  public.provider_weekly_availability, public.provider_coverage to authenticated;
-- "for all" con current_provider_id() lleva "to authenticated": sin él, toda lectura de anon falla.
create policy offerings_own on public.offerings
  for all to authenticated
  using (provider_id = public.current_provider_id() or public.is_admin())
  with check (provider_id = public.current_provider_id());
create policy price_tiers_own on public.offering_price_tiers
  for all to authenticated
  using (public.is_admin() or exists (
    select 1 from public.offerings o where o.id = offering_id and o.provider_id = public.current_provider_id()))
  with check (exists (
    select 1 from public.offerings o where o.id = offering_id and o.provider_id = public.current_provider_id()));
create policy availability_own on public.provider_weekly_availability
  for all to authenticated
  using (provider_id = public.current_provider_id() or public.is_admin())
  with check (provider_id = public.current_provider_id());
create policy coverage_own on public.provider_coverage
  for all to authenticated
  using (provider_id = public.current_provider_id() or public.is_admin())
  with check (provider_id = public.current_provider_id());

-- ── Reservas ──────────────────────────────────────────────────────────────

create type public.booking_status as enum (
  'pending_payment', 'expired', 'confirmed', 'acknowledged', 'rejected',
  'in_progress', 'completed', 'cancelled', 'disputed'
);

create function public.booking_transition_allowed(
  from_status public.booking_status,
  to_status public.booking_status
) returns boolean
language sql immutable as $$
  select case from_status
    when 'pending_payment' then to_status in ('confirmed', 'expired', 'cancelled')
    when 'confirmed'       then to_status in ('acknowledged', 'rejected', 'in_progress', 'cancelled', 'disputed')
    when 'acknowledged'    then to_status in ('in_progress', 'cancelled', 'disputed')
    when 'in_progress'     then to_status in ('completed', 'disputed')
    when 'completed'       then to_status in ('disputed')
    when 'disputed'        then to_status in ('completed', 'cancelled')
    else false
  end
$$;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  client_id uuid not null references public.profiles (id),
  provider_id uuid not null references public.providers (id),
  offering_id uuid not null references public.offerings (id),
  quote_token uuid,
  status public.booking_status not null default 'pending_payment',
  modality text not null check (modality = any (public.modality_codes())),
  subject_code text not null references public.subjects (code),
  level_code text not null references public.levels (code),
  duration_min integer not null check (duration_min = any (public.allowed_durations())),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  blocked_range tstzrange not null,
  party_size integer not null check (party_size between 1 and public.party_size_limit()),
  area_code text references public.areas (code),
  needs_nee boolean not null default false,
  address_line text check (char_length(address_line) <= 200), -- privado: nunca en una URL
  payment_deadline timestamptz not null,
  paid_at timestamptz,
  ack_deadline timestamptz,
  acknowledged_at timestamptz,
  -- Dinero congelado: lo calcula prepare_booking() y nadie lo cambia después.
  subtotal_clp integer not null,
  total_clp integer not null,
  vat_bp integer not null,
  net_total_clp integer not null,
  commission_pct smallint not null,
  launch_program boolean not null default false,
  commission_clp integer not null,
  provider_payout_clp integer not null,
  -- Fases 10 y 11: una clase puede venir de un paquete o de un cupo de curso.
  package_credit_id uuid,
  course_seat_id uuid,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (total_clp = subtotal_clp),
  check (provider_payout_clp = net_total_clp - commission_clp),
  check (modality <> 'at_client' or (area_code is not null and address_line is not null)),
  -- El horario lo protege la base, no el código. Desde pending_payment, con el margen incluido.
  constraint bookings_no_overlap exclude using gist (
    provider_id with =,
    blocked_range with &&
  ) where (status in ('pending_payment', 'confirmed', 'acknowledged', 'in_progress'))
);

create index bookings_client_idx on public.bookings (client_id);
create index bookings_provider_idx on public.bookings (provider_id, starts_at);

-- Quiénes van a la clase. Nombre y nivel se copian (congelados); learner_id es nulo
-- para un acompañante de otra familia.
create table public.booking_learners (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  learner_id uuid references public.learners (id) on delete set null,
  full_name text not null,
  level_code text not null references public.levels (code),
  primary key (booking_id, position)
);

-- ── Elegibilidad: una sola regla para búsqueda, cotización y reserva ─────

create function public.offering_subtotal_clp(
  p_offering_id uuid, p_modality text, p_party_size integer, p_duration_min integer
) returns integer
language sql stable security definer set search_path = public as $$
  select public.lesson_subtotal_clp(t.per_learner_hour_clp, p_party_size, p_duration_min)
  from public.offering_price_tiers t
  where t.offering_id = p_offering_id
    and t.modality_group = public.modality_group(p_modality)
    and t.min_party <= p_party_size
  order by t.min_party desc
  limit 1
$$;

-- Nota: el horario semanal no cruza medianoche en esta versión.
create function public.offering_is_eligible(
  o public.offerings,
  p_starts_at timestamptz,
  p_duration_min integer,
  p_modality text,
  p_level_code text,
  p_party_size integer,
  p_area_code text,
  p_needs_nee boolean
) returns boolean
language sql stable security definer set search_path = public as $$
  select o.published
     and p_level_code = any (o.levels)
     and p_modality = any (o.modalities)
     and p_duration_min = any (o.durations)
     and p_party_size between 1 and o.max_party_size
     and p_starts_at <= now() + make_interval(days => public.booking_horizon_days())
     and public.offering_subtotal_clp(o.id, p_modality, p_party_size, p_duration_min) is not null
     and exists (
       select 1 from public.providers p
       where p.id = o.provider_id
         and p.verification_status = 'verified'
         and p.accepting_bookings
         and p.credentials_valid_until > now()
         and p_modality = any (p.modalities)
         and (not coalesce(p_needs_nee, false) or 'nee' = any (p.features))
         and p_starts_at >= now() + make_interval(hours => p.min_notice_hours)
         and (p_modality <> 'online' or p.video_link is not null)
         and (p_modality <> 'at_provider' or (p.home_area_code is not null and p.space_address is not null))
         and exists (select 1 from public.provider_subjects s
                     where s.provider_id = p.id and s.subject_code = o.subject_code)
         and not exists (
           select 1 from public.bookings b
           where b.provider_id = p.id
             and b.status in ('pending_payment', 'confirmed', 'acknowledged', 'in_progress')
             and b.blocked_range && public.booking_blocked_range(p_starts_at, p_duration_min, p_modality, p.travel_buffer_min)))
     and (p_modality <> 'at_client' or exists (
       select 1 from public.provider_coverage c
       where c.provider_id = o.provider_id and c.area_code = p_area_code))
     and exists (
       select 1 from public.provider_weekly_availability w
       where w.provider_id = o.provider_id
         and w.weekday = extract(isodow from public.local_ts(p_starts_at))::smallint
         and public.local_ts(p_starts_at)::time >= w.start_time
         and public.local_ts(p_starts_at)::date = (public.local_ts(p_starts_at) + make_interval(mins => p_duration_min))::date
         and (public.local_ts(p_starts_at) + make_interval(mins => p_duration_min))::time <= w.end_time)
$$;

-- Programa de lanzamiento: 7% en las 3 primeras clases durante los 3 primeros meses
-- desde la verificación. El cupo se toma desde pending_payment y vuelve si la reserva muere.
create function public.launch_program_applies(p public.providers) returns boolean
language sql stable security definer set search_path = public as $$
  select p.verified_at is not null
     and now() < p.verified_at + make_interval(months => public.launch_program_months())
     and (select count(*) from public.bookings b
          where b.provider_id = p.id and b.launch_program
            and b.status in ('pending_payment', 'confirmed', 'acknowledged', 'in_progress', 'completed', 'disputed'))
         < public.launch_program_bookings()
$$;

-- ── Cotizaciones: sobreviven al login y garantizan el precio ─────────────

create table public.quotes (
  token uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.offerings (id) on delete cascade,
  starts_at timestamptz not null,
  duration_min integer not null,
  modality text not null,
  level_code text not null references public.levels (code),
  party_size integer not null check (party_size between 1 and public.party_size_limit()),
  area_code text references public.areas (code),
  needs_nee boolean not null default false,
  subtotal_clp integer not null,
  expires_at timestamptz not null default now() + make_interval(days => public.quote_ttl_days()),
  claimed_booking_id uuid references public.bookings (id),
  created_at timestamptz not null default now()
);

-- Sin políticas ni grants: solo por funciones.
alter table public.quotes enable row level security;
revoke all on public.quotes from anon, authenticated;

-- ── prepare_booking: el dinero se recalcula siempre en el servidor ───────

create function public.prepare_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o public.offerings;
  p public.providers;
  t public.provider_terms;
  q_subtotal integer;
  opening timestamptz;
begin
  select * into o from public.offerings where id = new.offering_id;
  if not found then
    raise exception 'Clase no disponible';
  end if;
  -- Bloquea al profesor: dos checkouts no toman a la vez el último cupo del lanzamiento.
  select * into p from public.providers where id = o.provider_id for update;
  if p.profile_id = new.client_id then
    raise exception 'No puedes reservar tus propias clases';
  end if;
  opening := public.platform_opening_at();
  if opening is not null and now() < opening then
    raise exception 'Profetopía abre el %', to_char(public.local_ts(opening), 'DD-MM-YYYY');
  end if;
  if not public.offering_is_eligible(o, new.starts_at, new.duration_min, new.modality, new.level_code,
                                     new.party_size, new.area_code, new.needs_nee) then
    raise exception 'Esta clase ya no está disponible para tu solicitud';
  end if;

  select * into t from public.provider_terms where provider_id = o.provider_id;

  -- La cotización garantiza el precio que vio el cliente.
  if new.quote_token is not null then
    select subtotal_clp into q_subtotal from public.quotes
    where token = new.quote_token and offering_id = o.id;
  end if;

  new.provider_id := o.provider_id;
  new.subject_code := o.subject_code;
  new.status := 'pending_payment';
  new.ends_at := new.starts_at + make_interval(mins => new.duration_min);
  new.blocked_range := public.booking_blocked_range(new.starts_at, new.duration_min, new.modality, p.travel_buffer_min);
  new.area_code := case new.modality
                     when 'at_client' then new.area_code
                     when 'at_provider' then p.home_area_code
                     else null end;
  if new.modality <> 'at_client' then
    new.address_line := null;
  end if;
  new.payment_deadline := now() + make_interval(mins => public.checkout_hold_minutes());
  new.paid_at := null;
  new.ack_deadline := null;
  new.acknowledged_at := null;
  new.package_credit_id := null;
  new.course_seat_id := null;

  new.subtotal_clp := coalesce(q_subtotal,
    public.offering_subtotal_clp(o.id, new.modality, new.party_size, new.duration_min));
  new.total_clp := new.subtotal_clp;
  new.vat_bp := public.vat_bp();
  new.net_total_clp := public.net_of_vat_clp(new.total_clp);
  new.launch_program := public.launch_program_applies(p);
  -- El lanzamiento reemplaza la tasa (no se suma al recargo).
  new.commission_pct := case
    when new.launch_program then public.launch_commission_pct()
    else t.commission_pct + case when t.penalty_surcharge_until > now() then t.penalty_surcharge_pct else 0 end
  end;
  new.commission_clp := public.commission_of_clp(new.net_total_clp, new.commission_pct);
  new.provider_payout_clp := new.net_total_clp - new.commission_clp;
  return new;
end
$$;

create trigger bookings_prepare
  before insert on public.bookings
  for each row execute function public.prepare_booking();

create function public.guard_booking_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status
     and not public.booking_transition_allowed(old.status, new.status) then
    raise exception 'Transición inválida: % → %', old.status, new.status;
  end if;
  if (new.subtotal_clp, new.total_clp, new.vat_bp, new.net_total_clp, new.commission_pct,
      new.launch_program, new.commission_clp, new.provider_payout_clp)
     is distinct from
     (old.subtotal_clp, old.total_clp, old.vat_bp, old.net_total_clp, old.commission_pct,
      old.launch_program, old.commission_clp, old.provider_payout_clp) then
    raise exception 'El dinero de una reserva está congelado';
  end if;
  if (new.client_id, new.provider_id, new.offering_id, new.modality, new.party_size)
     is distinct from (old.client_id, old.provider_id, old.offering_id, old.modality, old.party_size) then
    raise exception 'Ese dato de la reserva no cambia';
  end if;
  return new;
end
$$;

create trigger bookings_guard_update
  before update on public.bookings
  for each row execute function public.guard_booking_update();

-- Se lee por RLS; se escribe solo por funciones SECURITY DEFINER.
alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;
create policy bookings_read on public.bookings
  for select to authenticated
  using (client_id = auth.uid() or provider_id = public.current_provider_id() or public.is_admin());

alter table public.booking_learners enable row level security;
revoke all on public.booking_learners from anon, authenticated;
grant select on public.booking_learners to authenticated;
create policy booking_learners_read on public.booking_learners
  for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = booking_id
      and (b.client_id = auth.uid() or b.provider_id = public.current_provider_id() or public.is_admin())));

-- ── Pagos ─────────────────────────────────────────────────────────────────

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  kind text not null default 'booking' check (kind in ('booking')),
  provider_payment_id text not null unique,
  amount_clp integer not null check (amount_clp > 0),
  created_at timestamptz not null default now(),
  unique (booking_id, kind)
);

-- Pagos que no confirman nada (vencida, ya pagada, monto distinto): se reembolsan solos.
create table public.stray_payments (
  id uuid primary key default gen_random_uuid(),
  provider_payment_id text not null unique,
  booking_id uuid,
  amount_clp integer not null,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;
alter table public.stray_payments enable row level security;
revoke all on public.payments, public.stray_payments from anon, authenticated;
grant select on public.payments, public.stray_payments to authenticated;
create policy payments_read on public.payments
  for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.bookings b where b.id = booking_id and b.client_id = auth.uid()));
create policy stray_payments_read on public.stray_payments
  for select to authenticated using (public.is_admin());

-- ── Funciones del flujo ───────────────────────────────────────────────────

create function public.search_offerings(
  p_subject_code text,
  p_level_code text,
  p_modality text,
  p_area_code text,
  p_starts_at timestamptz,
  p_duration_min integer,
  p_party_size integer,
  p_needs_nee boolean
) returns table (
  offering_id uuid,
  provider_slug text,
  provider_name text,
  title text,
  home_area_code text,
  nee_experience boolean,
  subtotal_clp integer,
  rating_avg numeric,
  rating_count integer
)
language sql stable security definer set search_path = public as $$
  select o.id, p.slug, p.display_name, o.title, p.home_area_code, 'nee' = any (p.features),
         public.offering_subtotal_clp(o.id, p_modality, p_party_size, p_duration_min),
         p.rating_avg, p.rating_count
  from public.offerings o
  join public.providers p on p.id = o.provider_id
  join public.provider_terms t on t.provider_id = p.id
  where o.subject_code = p_subject_code
    and public.offering_is_eligible(o, p_starts_at, p_duration_min, p_modality, p_level_code,
                                    p_party_size, p_area_code, p_needs_nee)
  -- Donde el profe: primero los de la misma comuna. Después, la PUJA, nunca la tasa efectiva.
  order by (p_modality = 'at_provider' and p.home_area_code = p_area_code) desc,
           public.listing_score(p.rating_avg, p.rating_count, t.commission_pct) desc,
           o.created_at
$$;

-- Solo el service role, después del límite por IP.
create function public.create_quote(
  p_offering_id uuid,
  p_starts_at timestamptz,
  p_duration_min integer,
  p_modality text,
  p_level_code text,
  p_party_size integer,
  p_area_code text,
  p_needs_nee boolean
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o public.offerings;
  tok uuid;
begin
  select * into o from public.offerings where id = p_offering_id;
  if not found or not public.offering_is_eligible(o, p_starts_at, p_duration_min, p_modality, p_level_code,
                                                 p_party_size, p_area_code, p_needs_nee) then
    raise exception 'Esta clase no está disponible para tu solicitud';
  end if;
  insert into public.quotes (offering_id, starts_at, duration_min, modality, level_code, party_size,
                             area_code, needs_nee, subtotal_clp)
  values (o.id, p_starts_at, p_duration_min, p_modality, p_level_code, p_party_size,
          case when p_modality = 'at_client' then p_area_code end, coalesce(p_needs_nee, false),
          public.offering_subtotal_clp(o.id, p_modality, p_party_size, p_duration_min))
  returning token into tok;
  return tok;
end
$$;

-- El cliente, ya con sesión, elige a sus alumnos (y acompañantes) y toma el horario.
create function public.claim_quote(
  p_token uuid,
  p_learner_ids uuid[],
  p_guest_names text[] default '{}',
  p_address_line text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q public.quotes;
  b_id uuid;
  n_learners integer := coalesce(cardinality(p_learner_ids), 0);
  n_guests integer := coalesce(cardinality(p_guest_names), 0);
  any_nee boolean;
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para reservar';
  end if;
  select * into q from public.quotes where token = p_token for update;
  if not found or q.expires_at < now() then
    raise exception 'La cotización venció';
  end if;
  if q.claimed_booking_id is not null then
    -- Volver al mismo checkout (otra pestaña, recarga) devuelve la misma reserva.
    if exists (select 1 from public.bookings
               where id = q.claimed_booking_id and client_id = auth.uid() and status = 'pending_payment') then
      return q.claimed_booking_id;
    end if;
    raise exception 'Esta cotización ya se usó';
  end if;

  if n_learners < 1 then
    raise exception 'Elige al menos un alumno de tu cuenta';
  end if;
  if n_learners + n_guests <> q.party_size then
    raise exception 'La clase es para % alumno(s)', q.party_size;
  end if;
  if (select count(distinct x) from unnest(p_learner_ids) x) <> n_learners
     or (select count(*) from public.learners where id = any (p_learner_ids) and account_id = auth.uid()) <> n_learners then
    raise exception 'Alumno no válido';
  end if;
  if exists (select 1 from unnest(coalesce(p_guest_names, '{}')) g where char_length(trim(g)) not between 2 and 80) then
    raise exception 'Nombre de acompañante no válido';
  end if;
  if q.modality = 'at_client' and char_length(trim(coalesce(p_address_line, ''))) < 5 then
    raise exception 'Falta la dirección de la clase';
  end if;

  -- Si un alumno necesita NEE, la clase también: la base rechaza al profesor que no calza.
  select bool_or(needs_nee) into any_nee from public.learners where id = any (p_learner_ids);

  -- Lo demás (dinero, horario apartado, plazos) lo completa prepare_booking():
  -- los NOT NULL se revisan después del trigger BEFORE.
  insert into public.bookings (client_id, offering_id, quote_token, starts_at, duration_min, modality,
                               level_code, party_size, area_code, needs_nee, address_line)
  values (auth.uid(), q.offering_id, q.token, q.starts_at, q.duration_min, q.modality,
          q.level_code, q.party_size, q.area_code, q.needs_nee or coalesce(any_nee, false), trim(p_address_line))
  returning id into b_id;

  insert into public.booking_learners (booking_id, position, learner_id, full_name, level_code)
  select b_id, row_number() over (order by ord), l.id, l.full_name, l.level_code
  from unnest(p_learner_ids) with ordinality as x(id, ord)
  join public.learners l on l.id = x.id;

  insert into public.booking_learners (booking_id, position, learner_id, full_name, level_code)
  select b_id, n_learners + ord, null, trim(g), q.level_code
  from unnest(coalesce(p_guest_names, '{}')) with ordinality as y(g, ord);

  update public.quotes set claimed_booking_id = b_id where token = p_token;
  return b_id;
exception
  when exclusion_violation then
    raise exception 'Otra persona acaba de reservar ese horario' using errcode = '23P01';
end
$$;

-- Solo el service role: el regreso y el webhook llaman aquí después de consultar el pago a la API.
create function public.record_provider_payment(
  p_booking_id uuid,
  p_payment_id text,
  p_amount_clp integer
) returns text
language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
begin
  if exists (select 1 from public.payments where provider_payment_id = p_payment_id)
     or exists (select 1 from public.stray_payments where provider_payment_id = p_payment_id) then
    return 'already_recorded';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.status <> 'pending_payment' or b.total_clp <> p_amount_clp then
    insert into public.stray_payments (provider_payment_id, booking_id, amount_clp)
    values (p_payment_id, p_booking_id, p_amount_clp)
    on conflict (provider_payment_id) do nothing;
    return 'stray';
  end if;
  insert into public.payments (booking_id, provider_payment_id, amount_clp)
  values (b.id, p_payment_id, p_amount_clp);
  update public.bookings
     set status = 'confirmed',
         paid_at = now(),
         -- 12 h desde el pago o el inicio de la clase, lo que ocurra primero.
         ack_deadline = least(now() + make_interval(hours => public.ack_window_hours()), b.starts_at)
   where id = b.id;
  return 'confirmed';
end
$$;

create function public.acknowledge_booking(p_booking_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.bookings
     set status = 'acknowledged', acknowledged_at = now()
   where id = p_booking_id
     and provider_id = public.current_provider_id()
     and status = 'confirmed';
  if not found then
    raise exception 'No puedes confirmar esta clase';
  end if;
end
$$;

-- Enlace de videollamada o dirección: para la cuenta que reservó, desde que el profesor confirma.
create function public.get_booking_meeting_info(p_booking_id uuid)
returns table (modality text, video_link text, place_address text)
language plpgsql stable security definer set search_path = public as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where id = p_booking_id and client_id = auth.uid();
  if not found then
    raise exception 'Clase no encontrada';
  end if;
  if b.status not in ('acknowledged', 'in_progress') then
    raise exception 'Disponible cuando el profesor confirme la clase';
  end if;
  return query
    select b.modality,
           case when b.modality = 'online' then p.video_link end,
           case b.modality when 'at_provider' then p.space_address when 'at_client' then b.address_line end
    from public.providers p where p.id = b.provider_id;
end
$$;

-- Alumnos de una clase. La nota NEE (dato sensible) la ve la cuenta dueña y el profesor
-- solo desde que confirma y hasta 30 días después de la clase.
create function public.get_booking_learners(p_booking_id uuid)
returns table (seat smallint, full_name text, level_code text, needs_nee boolean, nee_notes text)
language plpgsql stable security definer set search_path = public as $$
declare
  b public.bookings;
  is_client boolean;
  provider_may_read boolean;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Clase no encontrada';
  end if;
  is_client := b.client_id = auth.uid();
  if not is_client and b.provider_id is distinct from public.current_provider_id() then
    raise exception 'Clase no encontrada';
  end if;
  provider_may_read := b.status in ('acknowledged', 'in_progress')
    or (b.status = 'completed' and b.ends_at > now() - interval '30 days');
  return query
    select bl.position, bl.full_name, bl.level_code,
           coalesce(l.needs_nee, false),
           case when is_client or provider_may_read then l.nee_notes end
    from public.booking_learners bl
    left join public.learners l on l.id = bl.learner_id
    where bl.booking_id = b.id
    order by bl.position;
end
$$;

-- pg_cron cada 5 minutos (se programa en la Fase 4):
--   select cron.schedule('expire-unpaid-bookings', '*/5 * * * *', 'select public.expire_unpaid_bookings()');
create function public.expire_unpaid_bookings() returns integer
language sql security definer set search_path = public as $$
  with expired as (
    update public.bookings set status = 'expired'
    where status = 'pending_payment' and payment_deadline < now()
    returning 1
  )
  select count(*)::integer from expired
$$;

-- ── Grants: cada función abierta a propósito ─────────────────────────────

revoke all on all functions in schema public from public, anon, authenticated;

-- Las usan restricciones CHECK y políticas: quien escribe o lee las necesita.
grant execute on function
  public.modality_codes(),
  public.provider_feature_codes(),
  public.allowed_durations(),
  public.party_size_limit()
to anon, authenticated;

grant execute on function
  public.auth_role(),
  public.is_admin(),
  public.is_system_context(),
  public.is_trusted_writer(),
  public.current_provider_id()
to authenticated;

grant execute on function
  public.search_offerings(text, text, text, text, timestamptz, integer, integer, boolean)
to anon, authenticated;

grant execute on function public.claim_quote(uuid, uuid[], text[], text) to authenticated;
grant execute on function public.acknowledge_booking(uuid) to authenticated;
grant execute on function public.get_booking_meeting_info(uuid) to authenticated;
grant execute on function public.get_booking_learners(uuid) to authenticated;

grant execute on function
  public.create_quote(uuid, timestamptz, integer, text, text, integer, text, boolean),
  public.record_provider_payment(uuid, text, integer),
  public.expire_unpaid_bookings()
to service_role;
