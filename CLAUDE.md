# CLAUDE.md — Profetopía

Contexto permanente del proyecto. **Este archivo es el resumen que se carga siempre; el detalle de cada área vive en `docs/`** (índice en §10).

- **Antes de tocar un área, lee su archivo de `docs/`**: ahí están las decisiones ya tomadas, con fecha y motivo. No las rehagas ni las contradigas sin decirlo antes.
- Si este resumen y un archivo de `docs/` difieren, **vale `docs/`**.
- Una decisión nueva se anota en el archivo de su área, con fecha y motivo; aquí solo si cambia una regla de este resumen.
- La ficha del nicho aprobada está en `docs/ficha-del-nicho.md` (aprobada el 2026-12-20).

---

## 1. Qué estamos construyendo

**Profetopía** (profetopia.cl, *por confirmar*) es un marketplace de **clases particulares y preuniversitario (PAES)** con **profesores titulados**, en Chile. Un apoderado o un alumno adulto ingresa lo que busca (materia, nivel, modalidad online o presencial, comuna si es presencial, fecha y hora, duración, número de alumnos y si necesita experiencia en NEE), revisa los profesores disponibles **en función de esos parámetros**, reserva, inicia sesión con Google para pagar, y el profesor hace la clase online (videollamada), a domicilio o en su espacio.

**El pago confirma la clase.** El profesor tiene **12 h desde el pago o hasta el inicio de la clase, lo que ocurra primero**, para confirmar que recibió la información; si rechaza o no confirma, se le penaliza según su reputación (la clase no se cancela sola).

La plataforma **vende la clase completa** y cobra una **comisión que elige el profesor entre 15% y 30% del valor sin impuesto** (parte en 20%); le paga el resto al profesor por transferencia los martes y viernes, contra boleta de honorarios aprobada.

**Es una aplicación web (PWA instalable).** Todo debe funcionar bien en un teléfono: ahí ocurre la mayoría del tráfico.

**Marca:** color de acento *por definir (Fase 3)*; tono cercano y claro, serio en seguridad de menores y dinero.

### Unidades de venta
1. **Clase individual** (1 alumno, 60/90/120 min) — núcleo, Fases 1–9.
2. **Clase para grupo pequeño** (2–5 alumnos juntos, tramos por alumno; tope 5 desde 2026-12-21) — núcleo, Fases 1–9.
3. **Paquete de clases** (N clases prepagadas, se agendan de a una) — Fase 10.
4. **Curso grupal con cupos** (preu PAES, sesiones fijas) — Fase 11.

El esquema del núcleo deja su lugar (`bookings.package_credit_id`, `bookings.course_seat_id`, nulos).

### Nombres
| Concepto | En el código | Lo que lee el cliente | Lo que lee el profesor |
|---|---|---|---|
| proveedor | `provider` | profesor/a | tú / tu perfil |
| servicio | `offering` | clase (materia + nivel) | tu clase |
| solicitud | `request` | lo que buscas | solicitud |
| tamaño del grupo | `party_size` | alumnos (1–5) | alumnos |
| cuenta que paga | `client` | tu cuenta | apoderado/a |
| perfil de alumno | `learner` | alumno/a | alumno/a |
| requisito / rasgo | `required_features` / `provider_features` (hoy: `nee`) | necesita NEE | experiencia NEE |
| modalidad | `modality`: `online` · `at_client` · `at_provider` | online · a domicilio · donde el profe | modalidad |
| cobertura | `provider_coverage` (sin `travel_fee`) | comuna | comunas donde vas |
| margen entre clases | `travel_buffer_min` | — | margen de traslado |
| cotización | `quote` | cotización | — |
| reserva | `booking` | clase reservada | clase |
| confirmar recepción | `acknowledge` | — | confirmar |
| paquete (Fase 10) | `package`, `package_credit` | paquete | paquete |
| curso (Fase 11) | `course`, `course_session`, `course_seat` | curso | curso |

---

## 2. Los tres roles

| Rol | Quién es | Qué hace |
|---|---|---|
| `client` | Apoderado (con uno o más alumnos a cargo) o alumno adulto | Busca, reserva, paga, califica |
| `provider` | Profesor/a titulado/a, persona natural, verificado/a | Publica clases (materias, niveles, modalidades, precios), define horario, cobertura, margen y su comisión, confirma o rechaza las clases pagadas, cobra |
| `admin` | Equipo Profetopía | Verifica profesores (cédula, título, inhabilidades, antecedentes), aprueba materias, modera, penaliza, reembolsa, paga, resuelve disputas |

`profiles.role` es el **modo activo** de la cuenta. **El rol se valida siempre en el servidor** (RLS + validación en el route handler o Server Action). Nadie reserva sus propias clases.

---

## 3. Stack
Turborepo + pnpm · Next.js (App Router), TypeScript estricto, Tailwind v4 · `packages/shared` (lógica de negocio pura con pruebas) · Supabase (Postgres + RLS + Auth con Google + Storage + Realtime + pg_cron) · Mercado Pago (Checkout Pro) · Resend · Web Push (VAPID) · Vercel · Sentry · Vitest + Playwright + banco SQL.

---

## 4. Decisiones de arquitectura
Detalle: `docs/arquitectura.md`.
- Una sola aplicación; el equipo en `/admin`. La frontera de seguridad real es RLS.
- `packages/shared` tiene la lógica de negocio; nada de lógica en componentes.
- PWA: **nunca dependas solo del push para algo con plazo**; el correo es el canal garantizado.
- pg_cron para lo de la base; pg_net dispara push y correo; toda ruta de cron exige `CRON_SECRET`.
- `create_quote()` solo la ejecuta el service role, después del límite por IP.

### Ambientes
| | Producción | Pruebas |
|---|---|---|
| Dirección | profetopia.cl *(por confirmar)* | `profetopia-pruebas.vercel.app` (Vercel: equipo JQG, proyecto `profetopia-pruebas`, raíz `apps/web`) |
| Supabase | *por crear* (organización Pro antes de abrir) | `profetopia-pruebas`, ref `bcbxaydjhnfwiakeokpf`, São Paulo (sa-east-1), plan gratis, cuenta jorgequezadaappstore. RLS automático en tablas nuevas; sin acceso automático de la API a tablas nuevas |
| Repo | github.com/JorgeQG/profetopia (público), rama `main` | misma rama: cada push a `main` despliega pruebas |
| Demo | (no aplica) | https://profetopia-demo.vercel.app (Vercel `profetopia-demo`, raíz `apps/demo`): búsqueda de solo lectura sobre la base de pruebas |
| Pagos | reales | prueba + pago simulado |
| `robots.txt` | abierto | cierra todo |

**Cada cambio va primero a pruebas y pasa a producción solo con el visto bueno del usuario**, revisado en su teléfono. Una migración no se deshace: se corrige con otra.

---

## 5. Convenciones
Detalle: `docs/convenciones.md`.
- Código, tablas y comentarios en **inglés**; textos visibles en **español de Chile**.
- TypeScript estricto, sin `any`. Zod en el borde de cada entrada, con el esquema en `packages/shared`.
- Server Components por defecto; Server Actions para mutaciones; la service role key nunca llega al navegador.
- **Toda regla que vive en SQL y en TypeScript se compara en `packages/shared/src/sql-parity.test.ts`.**
- Móvil primero: la página no se mueve de lado, no rebota, no se acerca; sin `type="date"`, `type="time"` ni `select` nativos; teclado numérico propio; `useUnsavedChanges` en todo formulario de edición; título dentro del campo.
- Toda ruta nueva en la raíz entra a la lista de enlaces reservados.

---

## 6. Reglas de negocio
Detalle: `docs/reglas-de-negocio.md` y `docs/modelo-de-datos.md`.

**Flujo.** Parámetros → `search_offerings()` devuelve solo lo que calza → `create_quote()` (token, vence a los 7 días, garantiza precio y horario) → login con Google → elige o crea los perfiles de alumno → `claim_quote(token)` crea la reserva en `pending_payment` y **toma el horario 30 minutos** → paga el **100%** → **confirmada** → el profesor confirma antes de `least(pagado + 12 h, inicio)`.

**Dinero.**
- Moneda **CLP**, **entero**, nunca `float`; toda cifra con sufijo `_clp`.
- **Ningún monto se toma del cliente.** Se recalcula en el servidor y queda **congelado en la reserva**.
- Subtotal = valor por alumno-hora de la modalidad (tramo por número de alumnos) × alumnos × duración. Sin traslado aparte. total = subtotal (impuesto incluido); neto = total ÷ (1 + IVA); comisión = tasa × neto; profesor = neto − comisión. **IVA 19% es supuesto hasta confirmar con contador** (puede ser exento → `vat_bp = 0`); el modelo y la tasa se congelan en cada reserva.
- Comisión: puja 15–30% (enteros), parte en 20%. Programa de lanzamiento: 7% en las primeras 3 clases durante los primeros 3 meses del profesor (reemplaza la tasa). Notas de **1,0 a 7,0** con un decimal (escala chilena, 2026-12-22). Posicionamiento: 65% calificación (normalizada 4,0–7,0; sin reseñas = 5,5) + 35% puja, nunca sobre la tasa efectiva.

**Reservas.**
- Franjas que no se superponen, más el margen de traslado del profesor en las clases a domicilio, asegurado por una restricción `EXCLUDE` sobre `blocked_range` desde `pending_payment`.
- Anticipación mínima por profesor (24 h por defecto); horizonte 3 meses; fecha y hora siempre en `America/Santiago`.
- Si la solicitud necesita NEE, solo se ofrecen profesores con esa experiencia, y la base rechaza la reserva forzada.
- Un profesor no aparece hasta estar `verified` (cédula, título, inhabilidades con menores, antecedentes vigentes), con horario y, si va a domicilio, cobertura.
- El enlace de videollamada y la dirección del espacio del profesor se ven solo desde `acknowledged`.

### Máquina de estados
```
pending_payment ──pagar──> confirmed ──confirma──> acknowledged ──> in_progress ──> completed
      │                        ├──rechaza──> rejected (reembolso 100% + penalización)
      └──30 min──> expired     └──problema──> disputed           (cancelled desde varios)
```
En `packages/shared/src/booking-state.ts` y en `booking_transition_allowed()`; la prueba de paridad las compara.

### Cancelación
| Momento | Qué pasa |
|---|---|
| Cliente, más de 48 h antes | 100% devuelto, o reagendar sin costo |
| Cliente, 48 h o menos | Sin devolución; el profesor recibe su parte como si hubiera hecho la clase |
| Cancela o no llega el profesor | 100% al cliente + penalización que elige el equipo |

Una clase reservada con menos de 48 h de anticipación nace sin reembolso: el checkout lo dice antes de pagar.

---

## 7. Seguridad
Detalle: `docs/seguridad.md`.
- RLS en todas las tablas. Reservas y cotizaciones solo se escriben por funciones `SECURITY DEFINER`.
- Una función nueva nace cerrada (necesita su `grant execute`). Funciones de admin con `admin_can('permiso')` y registro en `admin_actions`.
- Guards con `is_trusted_writer()`, nunca "`auth.uid()` es null". Políticas `for all` con funciones de rol llevan `to authenticated`.
- Extensiones en `extensions`. Webhook de pagos: firma primero, y el pago se consulta a la API.
- Sin datos personales en URLs, Sentry ni analítica.
- **Datos de alumnos (muchos menores):** mínimos; la información NEE es dato sensible, la ve solo el profesor de una clase desde `acknowledged` y el equipo con permiso. Certificados en bucket privado.

---

## 8. Cómo quiero que trabajes
1. **Plan primero.** Para una tarea no trivial, presenta el plan y espera aprobación.
2. **Una fase a la vez.**
3. **Migraciones inmutables.**
4. **Pruebas para dinero y estados**, obligatorias.
5. **Explica los trade-offs** antes de elegir.
6. **No inventes.** Si falta información de negocio, pregunta.
7. **Advierte lo delicado**: pagos, RLS, datos personales (sobre todo de menores).
8. **Revisa en un teléfono.**

---

## 9. Comandos
```bash
pnpm dev · pnpm build · pnpm typecheck · pnpm lint · pnpm test · pnpm test:e2e
pnpm db:start · pnpm db:stop · pnpm db:reset · pnpm db:test
```
- `db:*` usan un Postgres 16 **local y desechable** (`.pgdata`, puerto 54329) con una imitación mínima de Supabase (`supabase/tests/_supabase_stub.sql`): no hay Docker en el equipo (2026-12-20). `db:test` = base nueva + migraciones + seed + `supabase/tests/*.test.sql`.
- GitHub Actions (`.github/workflows/pruebas.yml`) corre lint, tipos, pruebas, compilación y `db:test` en cada pull request y en `main`.
- Las migraciones llegan al Supabase de pruebas pegándolas en su editor SQL (cuenta jorgequezadaappstore) y registrando la versión en `supabase_migrations.schema_migrations`: el conector de Supabase de Claude está en otra cuenta (ver `docs/pendientes.md`).

---

## 10. Dónde está el detalle (`docs/`)
| Archivo | Léelo antes de tocar… |
|---|---|
| `docs/ficha-del-nicho.md` | cualquier decisión de negocio (la ficha aprobada) |
| `docs/arquitectura.md` | crons, renderizado, ambientes, límites |
| `docs/convenciones.md` | cualquier formulario o pantalla |
| `docs/modelo-de-datos.md` | tablas, elegibilidad, cotización y reserva |
| `docs/reglas-de-negocio.md` | precios, comisión, estados, cancelación, verificación, reseñas |
| `docs/seguridad.md` | migraciones, RLS, funciones, buckets, datos de menores |
| `docs/pagos.md` | cobro, webhook, reembolsos, pagos al profesor |
| `docs/avisos.md` | notificaciones, push, correos |
| `docs/admin.md` | panel del equipo y permisos |
| `docs/lecciones.md` | antes de cada migración o publicación |
| `docs/fases.md` | qué está hecho y qué falta |
| `docs/pendientes.md` | decisiones abiertas |

**Estado:** Fases 0 y 1 terminadas (2026-12-20); Fase 2 (ingreso y registro por rol) en curso: ingreso por correo y contraseña, cuentas de prueba en `supabase/seed.sql`, panel del equipo con verificación, e inicio completo con el cuaderno animado. Ficha y plan de fases aprobados. Monorepo con Next.js 16.5 (Turbopack, Cache Components) en verde. **Next 16 cambia APIs: antes de escribir código de la web lee `apps/web/AGENTS.md` y la guía en `node_modules/next/dist/docs/`.** El repo es **público** en GitHub (decisión del usuario, 2026-12-20): nunca subas `.env` ni datos reales.

---

## 11. Decisiones pendientes
Bloquean trabajo concreto. **Pregunta antes de asumir.** Lista completa en `docs/pendientes.md`.
- **Contador, antes del primer pago real:** si las clases vendidas por Profetopía están afectas o exentas de IVA; documento al apoderado; boleta de honorarios del profesor y su retención.
- **Abogado, antes de abrir:** tratamiento de datos de menores y datos NEE (Ley 21.719), Términos y Privacidad.
- Dominio, fecha de apertura, color y logo.
- Supuestos de la ficha marcados *(supuesto)*.
