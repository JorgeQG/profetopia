-- 20261222120000_destacadas.sql — clases destacadas para la página de inicio.
--
-- El visitante sin cuenta no lee offerings ni providers (RLS). Esta función entrega
-- solo lo público de las clases que hoy podrían aparecer en una búsqueda: profesor
-- verificado, con certificados vigentes, que acepta reservas, materia aprobada y
-- clase publicada. Nada de dirección, enlace ni datos de contacto.
-- Orden: el mismo puntaje del catálogo (calificación + puja), nunca la tasa efectiva.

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
  rating_count integer
)
language sql stable security definer set search_path = public as $$
  select o.id, p.slug, p.display_name, o.title, o.subject_code, o.levels,
         array(select m from unnest(o.modalities) m where m = any (p.modalities)),
         (select min(t.per_learner_hour_clp) from public.offering_price_tiers t
          where t.offering_id = o.id and t.min_party = 1),
         'nee' = any (p.features), p.rating_avg, p.rating_count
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

revoke all on function public.featured_offerings(integer) from public, anon, authenticated;
grant execute on function public.featured_offerings(integer) to anon, authenticated;
