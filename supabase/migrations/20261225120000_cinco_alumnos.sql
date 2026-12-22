-- Grupos de hasta 5 alumnos (pedido del usuario, 2026-12-21; antes 4).
-- Todas las restricciones de party_size, max_party_size y min_party llaman a esta
-- función, así que basta con cambiarla. booking_learners tenía el 4 escrito a mano:
-- pasa a usar la misma función.

create or replace function public.party_size_limit() returns integer
language sql immutable as $$ select 5 $$;

alter table public.booking_learners drop constraint booking_learners_position_check;
alter table public.booking_learners
  add constraint booking_learners_position_check check (position between 1 and public.party_size_limit());
