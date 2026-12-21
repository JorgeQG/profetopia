-- 20261224120000_notas.sql — calificaciones en la escala chilena de 1 a 7 (pedido del usuario, 2026-12-22).
--
--   · providers.rating_avg pasa a 1,0–7,0 (CHECK). Lo que hubiera en la escala 1–5 se convierte
--     con la misma proporción: 1 + (nota − 1) × 1,5, redondeado a un decimal.
--   · listing_score normaliza la nota sobre 4,0–7,0 y cuenta como 5,5 a quien no tiene reseñas:
--     es exactamente la regla anterior (3,0–5,0; 4,0) llevada a la nueva escala, así que el orden
--     del catálogo no cambia. Espejo: packages/shared/src/pricing.ts.

update public.providers
set rating_avg = round(1 + (rating_avg - 1) * 1.5, 1)
where rating_avg is not null and rating_avg <= 5;

alter table public.providers
  add constraint providers_rating_avg_range check (rating_avg is null or rating_avg between 1 and 7);

create or replace function public.listing_score(rating_avg numeric, rating_count integer, bid_pct integer) returns numeric
language sql immutable as $$
  select 0.65 * least(1, greatest(0, ((case when rating_count > 0 and rating_avg is not null then rating_avg else 5.5 end) - 4) / 3.0))
       + 0.35 * least(1, greatest(0, (bid_pct - 15) / 15.0))
$$;
