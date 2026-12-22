# Modelo de datos — Profetopía

> Basado en el núcleo de Eatopía (`0001_core.sql` del skill), adaptado el 2026-12-20. Las reglas de seguridad de cada tabla están en `seguridad.md`.

## Qué cambia respecto del núcleo de Eatopía

| Eatopía | Profetopía | Motivo |
|---|---|---|
| Servicio en casa del cliente | `modality` por reserva: `online`, `at_client`, `at_provider` | Cada profesor elige qué modalidades ofrece (ficha, 2026-12-20) |
| Traslado por región (`travel_fee`) | **No existe.** El precio presencial ya incluye el traslado | Precio por modalidad (ficha) |
| Requisitos de la cocina | `required_features` de la solicitud vs `provider_features` del profesor; hoy solo `nee` | Filtro NEE (ficha) |
| Una reserva por día | Franjas sin superposición + margen de traslado | Agenda en franjas (supuesto de la ficha) |
| Comensales con tramos | `party_size` 1–5 con tramos por alumno | Clase individual y de grupo pequeño |
| La cuenta es el comensal | Cuenta que paga (`client`) + perfiles de alumno (`learners`) | Apoderados con hijos (ficha) |

## Tablas nuevas o cambiadas

| Tabla | Qué guarda | Quién escribe |
|---|---|---|
| `subjects`, `levels` | Listas cerradas de materias y niveles (básica, media, PAES, universidad). Hay espejo en `packages/shared` y la prueba de paridad las compara | Solo migraciones |
| `providers` | Lo del núcleo más `modalities` (las que ofrece), `travel_buffer_min` (0–120; por defecto 30) *(supuesto)*, `min_notice_hours` (por defecto 24, rango 2–72) *(supuesto)*, `provider_features` (`nee`), comuna del espacio, dirección del espacio (privada) y `video_link` (privado) | El profesor, con guards |
| `provider_credentials` | El título (tipo, institución, año), las materias aprobadas con ese título y los certificados con su vencimiento | El profesor sube; el equipo revisa por función |
| `offerings` | Una clase = materia + niveles + modalidades habilitadas + duraciones permitidas (60/90/120) *(supuesto)* + `max_party` (1–5; tope en `party_size_limit()`, subido de 4 a 5 el 2026-12-21) | El profesor, solo con materias aprobadas (trigger) |
| `offering_price_tiers` | `(offering_id, modality_group, min_party, per_learner_hour_clp)`; `modality_group` es `online` o `in_person`. Debe existir un tramo `min_party = 1` por cada modalidad habilitada | El profesor |
| `provider_coverage` | Comunas a las que va a domicilio (sin traslado) | El profesor |
| `learners` | Perfil de alumno: `account_id`, nombre, nivel, `needs_nee`, nota NEE (sensible) | La cuenta dueña |
| `booking_learners` | Qué alumnos van a la clase (copia de nombre y nivel congelados; la nota NEE se lee en vivo por función) | Solo funciones |
| `bookings` | Lo del núcleo más `modality`, `subject`, `level`, `duration_min`, `blocked_range`, `vat_bp` y `vat_model` congelados, `package_credit_id` y `course_seat_id` (nulos hasta las Fases 10 y 11) | Solo funciones |

## Elegibilidad (una sola función, usada por búsqueda, cotización y reserva)
Una clase calza con la solicitud si se cumple todo esto:
- La materia coincide y el nivel está en los niveles de la clase.
- La modalidad está habilitada en el profesor y en la clase.
- `at_client`: la comuna de la solicitud está en la cobertura del profesor.
- `at_provider`: el profesor tiene espacio declarado. La búsqueda ordena por su comuna, y la cercanía entre comunas queda para después.
- `party_size ≤ max_party`, y la duración está entre las permitidas.
- Si la solicitud trae `nee`, el profesor tiene `nee` en sus `provider_features`.
- El inicio cumple la anticipación mínima y cae dentro del horizonte de 3 meses.
- El horario está dentro de la disponibilidad del profesor y `blocked_range` no choca con otra reserva viva.
- El profesor está `verified`, con los certificados vigentes y con las reservas abiertas.

## El horario y el margen
- `blocked_range = tstzrange(starts_at − m, ends_at + m)`, donde `m = travel_buffer_min` si la modalidad es `at_client` y `0` si no. Se calcula y se congela en `prepare_booking()`.
- `EXCLUDE using gist (provider_id with =, blocked_range with &&) where (status in ('pending_payment','confirmed','acknowledged','in_progress'))`.
- Así, dos clases online seguidas caben sin espacio entre ellas, y una clase a domicilio aparta el margen antes y después. *(2026-12-20, supuesto de la ficha)*

## Precio (función pura con espejo en SQL)
```
tier           = mayor min_party ≤ party_size, en el modality_group de la modalidad
subtotal_clp   = round_half_up(tier.per_learner_hour_clp × party_size × duration_min / 60)
total_clp      = subtotal_clp                 (sin traslado ni extras en el núcleo)
```
El resto del desglose está en `pagos.md`.

## Implementación (Fase 1, 2026-12-20)
Migración `supabase/migrations/20261220120000_core.sql`. Decisiones tomadas al escribirla (*supuesto* = revisar con el usuario):
- **Materias y niveles** son tablas con lista cerrada y espejo en `packages/shared/src/catalog.ts` (la prueba de paridad compara código y nombre). Materias: Matemática, Lenguaje, Inglés, Historia, Ciencias Naturales, Biología, Física, Química, Filosofía, Cálculo, Álgebra, Estadística, Programación *(supuesto)*. Niveles: básica, media, PAES, universidad.
- **Comunas:** tabla `areas` con las 52 comunas de la Región Metropolitana; la interfaz las lee de la base (sin espejo TS).
- **Para ofrecer online, el profesor debe tener su enlace de videollamada** guardado; para "donde el profe", comuna y dirección del espacio *(supuesto)*.
- **Certificados:** `providers.credentials_valid_until` (lo fija el equipo); vencido, el profesor sale de la búsqueda. Los documentos y su revisión llegan en la Fase 6.
- **Materias aprobadas:** `provider_subjects`, solo escribible por el equipo; un trigger impide publicar una clase de una materia no aprobada.
- **Acompañantes:** `claim_quote` exige al menos un alumno de la cuenta; el resto pueden ser nombres de acompañantes (`booking_learners.learner_id` nulo).
- **NEE forzado:** si un alumno elegido tiene `needs_nee`, la reserva queda con `needs_nee` y la elegibilidad rechaza a un profesor sin esa experiencia.
- **La cotización no guarda direcciones**: la dirección de una clase a domicilio se pide al reclamar (`claim_quote(..., p_address_line)`).
- **Apertura:** `platform_schedule('opening_at')`; sin fila, abierto (pruebas).
- **Permisos verificados en el Supabase real:** anon solo ejecuta `search_offerings` y los catálogos que usan los CHECK; RLS en todas las tablas.
