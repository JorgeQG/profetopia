-- 20261221120000_registro.sql — Fase 2: registro por rol y verificación del profesor.
--
--   · El apoderado (o alumno adulto) completa su perfil y crea sus alumnos por la API (RLS).
--   · El profesor postula: título, materias que pide, modalidades, comuna y cuatro
--     documentos en un bucket privado. become_provider() y submit_provider_application()
--     son las únicas puertas para cambiar de rol y de estado.
--   · El equipo revisa con admin_review_provider(): aprueba materias, fija el vencimiento
--     de los certificados, verifica, rechaza o suspende. Cada acción queda en admin_actions.
--   · Permisos del equipo: admin_can('permiso') desde ya; el panel completo es la Fase 6.
--
-- Migración inmutable: una vez aplicada, se corrige con otra nueva.

-- ── Perfil: teléfono chileno ─────────────────────────────────────────────

alter table public.profiles
  add constraint profiles_phone_cl check (phone is null or phone ~ '^\+569[0-9]{8}$');

-- ── Permisos del equipo ──────────────────────────────────────────────────

create table public.admin_permissions (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- 'all' concede todo. Lista cerrada: una migración agrega permisos nuevos.
  permission text not null check (permission in ('all', 'verify_providers')),
  granted_at timestamptz not null default now(),
  primary key (profile_id, permission)
);

alter table public.admin_permissions enable row level security;
revoke all on public.admin_permissions from anon, authenticated;
grant select on public.admin_permissions to authenticated;
create policy admin_permissions_read_own on public.admin_permissions
  for select to authenticated using (profile_id = auth.uid());

create function public.admin_can(p_permission text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() and exists (
    select 1 from public.admin_permissions
    where profile_id = auth.uid() and permission in ('all', p_permission)
  )
$$;

-- Registro de lo que hace el equipo. Solo lo escriben funciones.
create table public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid not null references public.profiles (id),
  action text not null,
  target_table text not null,
  target_id uuid not null,
  note text,
  created_at timestamptz not null default now()
);

create index admin_actions_target_idx on public.admin_actions (target_table, target_id);

alter table public.admin_actions enable row level security;
revoke all on public.admin_actions from anon, authenticated;
grant select on public.admin_actions to authenticated;
create policy admin_actions_read on public.admin_actions
  for select to authenticated using (public.is_admin());

-- ── Profesor: título y postulación ───────────────────────────────────────

alter table public.providers
  add column degree_title text check (char_length(degree_title) between 5 and 120),
  add column degree_institution text check (char_length(degree_institution) between 3 and 120),
  add column submitted_at timestamptz,
  -- Lo escribe el equipo al rechazar o suspender; el profesor lo lee.
  add column review_note text check (char_length(review_note) <= 1000);

-- El guard del núcleo protege estado, certificados y reseñas; este, la revisión.
create function public.guard_provider_review() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.submitted_at := null;
    new.review_note := null;
  elsif new.submitted_at is distinct from old.submitted_at
     or new.review_note is distinct from old.review_note then
    raise exception 'Ese dato cambia solo por su función';
  end if;
  return new;
end
$$;

create trigger providers_guard_review
  before insert or update on public.providers
  for each row execute function public.guard_provider_review();

-- Materias que el profesor pide; el equipo aprueba cada una (pasa a provider_subjects).
create table public.provider_subject_requests (
  provider_id uuid not null references public.providers (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  primary key (provider_id, subject_code)
);

alter table public.provider_subject_requests enable row level security;
revoke all on public.provider_subject_requests from anon, authenticated;
grant select on public.provider_subject_requests to authenticated;
create policy subject_requests_read on public.provider_subject_requests
  for select to authenticated
  using (provider_id = public.current_provider_id() or public.admin_can('verify_providers'));

-- ── Documentos del profesor (bucket privado provider-documents) ──────────

create function public.provider_document_kinds() returns text[]
language sql immutable as $$ select array['id_card', 'degree', 'inhabilidades', 'antecedentes'] $$;

create table public.provider_documents (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  kind text not null check (kind = any (public.provider_document_kinds())),
  -- Ruta dentro del bucket: <provider_id>/<archivo>. Vale el más reciente de cada tipo.
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  uploaded_at timestamptz not null default now(),
  check (storage_path like provider_id::text || '/%')
);

create index provider_documents_provider_idx on public.provider_documents (provider_id, kind, uploaded_at desc);

alter table public.provider_documents enable row level security;
revoke all on public.provider_documents from anon, authenticated;
grant select, insert on public.provider_documents to authenticated;
create policy provider_documents_read on public.provider_documents
  for select to authenticated
  using (provider_id = public.current_provider_id() or public.admin_can('verify_providers'));
-- Sube documentos mientras no esté verificado (después, renovar es con el equipo).
create policy provider_documents_insert_own on public.provider_documents
  for insert to authenticated
  with check (
    provider_id = public.current_provider_id()
    and exists (select 1 from public.providers p
                where p.id = provider_id and p.verification_status in ('unsubmitted', 'rejected'))
  );

-- Bucket privado: cada profesor escribe y lee su carpeta; el equipo con permiso lee todo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('provider-documents', 'provider-documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']);

create policy provider_documents_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'provider-documents'
              and (storage.foldername(name))[1] = public.current_provider_id()::text);
create policy provider_documents_download on storage.objects
  for select to authenticated
  using (bucket_id = 'provider-documents'
         and ((storage.foldername(name))[1] = public.current_provider_id()::text
              or public.admin_can('verify_providers')));

-- ── Funciones del registro ───────────────────────────────────────────────

create function public.slugify(p text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(
    lower(translate(p, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')), '[^a-z0-9]+', '-', 'g'))
$$;

-- Pasa la cuenta a modo profesor y crea su ficha (sin verificar). Idempotente.
create function public.become_provider(p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  pid uuid;
  base text;
  candidate text;
  n integer := 1;
begin
  if me is null then
    raise exception 'Inicia sesión primero';
  end if;
  if public.auth_role() = 'admin' then
    raise exception 'Una cuenta del equipo no puede ser profesor';
  end if;
  select id into pid from public.providers where profile_id = me;
  if pid is null then
    if char_length(coalesce(trim(p_display_name), '')) < 3 then
      raise exception 'Escribe tu nombre como lo verán los apoderados';
    end if;
    base := nullif(public.slugify(p_display_name), '');
    base := coalesce(base, 'profe');
    candidate := base;
    while exists (select 1 from public.providers where slug = candidate) loop
      n := n + 1;
      candidate := base || '-' || n;
    end loop;
    insert into public.providers (profile_id, slug, display_name)
    values (me, candidate, trim(p_display_name))
    returning id into pid;
  end if;
  update public.profiles set role = 'provider' where id = me;
  return pid;
end
$$;

-- Envía la postulación al equipo. Exige ficha, título, materias, modalidades y los cuatro documentos.
create function public.submit_provider_application(p_subjects text[]) returns void
language plpgsql security definer set search_path = public as $$
declare
  p public.providers;
  missing text[];
begin
  select * into p from public.providers where profile_id = auth.uid() for update;
  if not found then
    raise exception 'Primero crea tu ficha de profesor';
  end if;
  if p.verification_status not in ('unsubmitted', 'rejected') then
    raise exception 'Tu postulación ya está en revisión o aprobada';
  end if;
  if p.degree_title is null or p.degree_institution is null then
    raise exception 'Falta tu título y la institución que lo entregó';
  end if;
  if char_length(coalesce(p.bio, '')) < 40 then
    raise exception 'Cuéntales a los apoderados cómo haces clases (al menos 40 letras)';
  end if;
  if cardinality(p.modalities) = 0 then
    raise exception 'Elige al menos una modalidad';
  end if;
  if p.modalities && array['at_client', 'at_provider'] and p.home_area_code is null then
    raise exception 'Elige tu comuna para las clases presenciales';
  end if;
  if coalesce(cardinality(p_subjects), 0) = 0 then
    raise exception 'Elige al menos una materia';
  end if;
  if exists (select 1 from unnest(p_subjects) s where s not in (select code from public.subjects)) then
    raise exception 'Hay una materia que no existe';
  end if;
  select array_agg(k) into missing
  from unnest(public.provider_document_kinds()) k
  where not exists (select 1 from public.provider_documents d where d.provider_id = p.id and d.kind = k);
  if missing is not null then
    raise exception 'Faltan documentos: %', array_to_string(missing, ', ');
  end if;

  delete from public.provider_subject_requests where provider_id = p.id and status <> 'approved';
  insert into public.provider_subject_requests (provider_id, subject_code)
  select p.id, s from unnest(p_subjects) s
  on conflict (provider_id, subject_code) do nothing;

  perform set_config('app.system_context', 'on', true);
  update public.providers
  set verification_status = 'pending', submitted_at = now(), review_note = null
  where id = p.id;
  perform set_config('app.system_context', 'off', true);
end
$$;

-- El equipo decide: 'verify' (con materias aprobadas y meses de vigencia), 'reject' o 'suspend' (con nota).
create function public.admin_review_provider(
  p_provider_id uuid,
  p_decision text,
  p_approved_subjects text[] default '{}',
  p_valid_months integer default null,
  p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  p public.providers;
  note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not public.admin_can('verify_providers') then
    raise exception 'No tienes permiso para verificar profesores';
  end if;
  select * into p from public.providers where id = p_provider_id for update;
  if not found then
    raise exception 'Profesor no encontrado';
  end if;

  if p_decision = 'verify' then
    if p.verification_status not in ('pending', 'suspended') then
      raise exception 'Solo se verifica una postulación en revisión o una cuenta suspendida';
    end if;
    if coalesce(cardinality(p_approved_subjects), 0) = 0 then
      raise exception 'Aprueba al menos una materia';
    end if;
    if exists (select 1 from unnest(p_approved_subjects) s
               where s not in (select subject_code from public.provider_subject_requests where provider_id = p.id)
                 and s not in (select subject_code from public.provider_subjects where provider_id = p.id)) then
      raise exception 'Solo se aprueban materias que el profesor pidió';
    end if;
    if p_valid_months is null or p_valid_months not between 1 and 24 then
      raise exception 'Indica cuántos meses valen los certificados (1 a 24)';
    end if;
    if exists (select 1 from unnest(public.provider_document_kinds()) k
               where not exists (select 1 from public.provider_documents d where d.provider_id = p.id and d.kind = k)) then
      raise exception 'Faltan documentos del profesor';
    end if;
    insert into public.provider_subjects (provider_id, subject_code)
    select p.id, s from unnest(p_approved_subjects) s
    on conflict do nothing;
    update public.provider_subject_requests
    set status = case when subject_code = any (p_approved_subjects) then 'approved' else 'rejected' end,
        reviewed_at = now()
    where provider_id = p.id and status = 'pending';
    update public.providers
    set verification_status = 'verified',
        verified_at = coalesce(verified_at, now()),
        credentials_valid_until = now() + make_interval(months => p_valid_months),
        review_note = note
    where id = p.id;

  elsif p_decision = 'reject' then
    if p.verification_status <> 'pending' then
      raise exception 'Solo se rechaza una postulación en revisión';
    end if;
    if note is null then
      raise exception 'Escribe el motivo: el profesor lo leerá';
    end if;
    update public.provider_subject_requests set status = 'rejected', reviewed_at = now()
    where provider_id = p.id and status = 'pending';
    update public.providers set verification_status = 'rejected', review_note = note where id = p.id;

  elsif p_decision = 'suspend' then
    if p.verification_status <> 'verified' then
      raise exception 'Solo se suspende a un profesor verificado';
    end if;
    if note is null then
      raise exception 'Escribe el motivo: el profesor lo leerá';
    end if;
    update public.providers set verification_status = 'suspended', review_note = note where id = p.id;

  else
    raise exception 'Decisión desconocida: %', p_decision;
  end if;

  insert into public.admin_actions (admin_id, action, target_table, target_id, note)
  values (auth.uid(), 'provider_' || p_decision, 'providers', p.id, note);
end
$$;

-- ── Grants ───────────────────────────────────────────────────────────────

revoke all on function
  public.admin_can(text),
  public.guard_provider_review(),
  public.provider_document_kinds(),
  public.slugify(text),
  public.become_provider(text),
  public.submit_provider_application(text[]),
  public.admin_review_provider(uuid, text, text[], integer, text)
from public, anon, authenticated;

-- provider_document_kinds la usa el CHECK de provider_documents; admin_can, las políticas.
grant execute on function
  public.admin_can(text),
  public.provider_document_kinds(),
  public.become_provider(text),
  public.submit_provider_application(text[]),
  public.admin_review_provider(uuid, text, text[], integer, text)
to authenticated;
