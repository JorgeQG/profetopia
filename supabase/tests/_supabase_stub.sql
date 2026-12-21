-- Imitación mínima de Supabase para correr el banco SQL en un Postgres 16 local,
-- sin Docker (decisión del 2026-12-20: el equipo no tiene Docker).
-- Solo para pruebas: NUNCA se aplica en un proyecto real de Supabase.
--
-- Reproduce lo que las migraciones necesitan de Supabase:
--   roles anon / authenticated / service_role,
--   auth.users con raw_user_meta_data,
--   auth.uid() y auth.role() leídos de request.jwt.claims (igual que PostgREST).

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end
$$;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- pgcrypto vive en "extensions", como en Supabase (el seed cifra contraseñas con crypt()).
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Las columnas que el seed escribe para que el ingreso con correo funcione en Supabase.
create table auth.users (
  instance_id uuid,
  id uuid primary key default gen_random_uuid(),
  aud text,
  role text,
  email text unique,
  encrypted_password text,
  email_confirmed_at timestamptz,
  raw_app_meta_data jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  confirmation_token text,
  recovery_token text,
  email_change_token_new text,
  email_change_token_current text,
  email_change text,
  phone_change text,
  phone_change_token text,
  reauthentication_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider_id text not null,
  provider text not null,
  identity_data jsonb not null,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  unique (provider_id, provider)
);

-- Storage mínimo: buckets, objetos con RLS y storage.foldername() como en Supabase.
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid,
  created_at timestamptz not null default now(),
  unique (bucket_id, name)
);

alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
grant select on storage.buckets to authenticated, service_role;

create function storage.foldername(name text) returns text[]
language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;

grant execute on function storage.foldername(text) to anon, authenticated, service_role;

create function auth.uid() returns uuid
language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

create function auth.role() returns text
language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
$$;

grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;

-- Como Supabase: el service role lee y escribe todo lo que se le conceda,
-- y se salta RLS (bypassrls).
alter default privileges in schema public grant all on tables to service_role;

-- ── Ayudas del banco ─────────────────────────────────────────────────────

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Actúa como un usuario con sesión (o como anon si p_user es null).
create function tests.act_as(p_user uuid) returns void
language plpgsql as $$
begin
  if p_user is null then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    execute 'set local role anon';
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
  end if;
end
$$;

create function tests.act_as_service() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  execute 'set local role service_role';
end
$$;

-- Vuelve al superusuario sin petición (como una migración o pg_cron).
create function tests.act_as_system() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end
$$;

-- Ejecuta p_sql y exige que falle con un mensaje que contenga p_fragment.
create function tests.expect_error(p_name text, p_sql text, p_fragment text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(lower(p_fragment) in lower(sqlerrm)) = 0 then
      raise exception 'FALLA %: esperaba un error con "%", llegó "%"', p_name, p_fragment, sqlerrm;
    end if;
    raise notice 'ok - %', p_name;
    return;
  end;
  raise exception 'FALLA %: debía fallar y no falló', p_name;
end
$$;

create function tests.check(p_name text, p_ok boolean) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then
    raise exception 'FALLA %', p_name;
  end if;
  raise notice 'ok - %', p_name;
end
$$;

-- Próximo día de la semana (ISO, 1 = lunes) a la hora local dada, al menos p_min_days adelante.
create function tests.next_local(p_isodow int, p_time time, p_min_days int default 3) returns timestamptz
language sql stable as $$
  select ((d::date + p_time) at time zone 'America/Santiago')
  from generate_series(current_date + p_min_days, current_date + p_min_days + 6, interval '1 day') d
  where extract(isodow from d) = p_isodow
  limit 1
$$;

-- Hora local dentro de p_days días (0 = hoy, en America/Santiago).
create function tests.local_at(p_days int, p_time time) returns timestamptz
language sql stable as $$
  select (((now() at time zone 'America/Santiago')::date + p_days) + p_time) at time zone 'America/Santiago'
$$;

-- Reserva de punta a punta como lo hace la app: el servidor cotiza, el cliente reclama.
-- Deja la sesión como sistema. (Usa funciones de las migraciones: se resuelven al llamarla.)
create function tests.book(
  p_client uuid, p_offering uuid, p_starts timestamptz, p_duration int, p_modality text,
  p_level text, p_party int, p_area text, p_learners uuid[],
  p_guests text[] default '{}', p_address text default null, p_needs_nee boolean default false
) returns uuid
language plpgsql as $$
declare
  q uuid;
  b uuid;
begin
  perform tests.act_as_service();
  q := public.create_quote(p_offering, p_starts, p_duration, p_modality, p_level, p_party, p_area, p_needs_nee);
  perform tests.act_as(p_client);
  b := public.claim_quote(q, p_learners, p_guests, p_address);
  perform tests.act_as_system();
  return b;
end
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;
