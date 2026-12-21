-- 20261223120000_fotos.sql — foto del profesor en sus tarjetas (pedido del usuario, 2026-12-22).
--
--   · Bucket PÚBLICO provider-photos: la foto se muestra a cualquier visitante, igual que
--     el nombre. Solo fotos (JPG, PNG, WEBP) de hasta 2 MB.
--   · Cada profesor escribe solo en su carpeta <provider_id>/; providers.photo_path guarda
--     la ruta y un CHECK impide apuntar a la carpeta de otro.
--   · search_offerings y featured_offerings devuelven photo_path (cambia el tipo de
--     retorno: se recrean y se vuelven a abrir con su grant).
--   · Los profesores del seed no tienen foto: la interfaz muestra sus iniciales.

alter table public.providers
  add column photo_path text check (photo_path like id::text || '/%' and char_length(photo_path) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('provider-photos', 'provider-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy provider_photos_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'provider-photos'
              and (storage.foldername(name))[1] = public.current_provider_id()::text);
create policy provider_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'provider-photos'
         and (storage.foldername(name))[1] = public.current_provider_id()::text);

drop function public.search_offerings(text, text, text, text, timestamptz, integer, integer, boolean);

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
  rating_count integer,
  photo_path text
)
language sql stable security definer set search_path = public as $$
  select o.id, p.slug, p.display_name, o.title, p.home_area_code, 'nee' = any (p.features),
         public.offering_subtotal_clp(o.id, p_modality, p_party_size, p_duration_min),
         p.rating_avg, p.rating_count, p.photo_path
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

drop function public.featured_offerings(integer);

create function public.featured_offerings(p_limit integer default 6)
returns table (
  offering_id uuid,
  provider_slug text,
  provider_name text,
  title text,
  subject_code text,
  levels text[],
  modalities text[],
  from_per_hour_clp integer,
  nee_experience boolean,
  rating_avg numeric,
  rating_count integer,
  photo_path text
)
language sql stable security definer set search_path = public as $$
  select o.id, p.slug, p.display_name, o.title, o.subject_code, o.levels,
         array(select m from unnest(o.modalities) m where m = any (p.modalities)),
         (select min(t.per_learner_hour_clp) from public.offering_price_tiers t
          where t.offering_id = o.id and t.min_party = 1),
         'nee' = any (p.features), p.rating_avg, p.rating_count, p.photo_path
  from public.offerings o
  join public.providers p on p.id = o.provider_id
  join public.provider_terms pt on pt.provider_id = p.id
  where o.published
    and p.verification_status = 'verified'
    and p.accepting_bookings
    and p.credentials_valid_until > now()
    and exists (select 1 from public.provider_subjects s
                where s.provider_id = p.id and s.subject_code = o.subject_code)
    and exists (select 1 from public.offering_price_tiers t where t.offering_id = o.id and t.min_party = 1)
  order by public.listing_score(p.rating_avg, p.rating_count, pt.commission_pct) desc, o.created_at
  limit least(greatest(coalesce(p_limit, 6), 1), 24)
$$;

revoke all on function
  public.search_offerings(text, text, text, text, timestamptz, integer, integer, boolean),
  public.featured_offerings(integer)
from public, anon, authenticated;
grant execute on function
  public.search_offerings(text, text, text, text, timestamptz, integer, integer, boolean),
  public.featured_offerings(integer)
to anon, authenticated;
