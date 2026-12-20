> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Seguridad

Léelo antes de cada migración, política o función nueva. Cada punto salió de un caso real en Eatopía.

## Base de datos
- **RLS activado en todas las tablas**, sin excepción. Una tabla sin política es inaccesible, y así debe ser hasta que se decida quién la lee.
- Las políticas usan funciones `SECURITY DEFINER` con `set search_path`: `auth_role()`, `is_admin()`, `current_provider_id()`. Son `SECURITY DEFINER` para no caer en recursión infinita al consultar `profiles` desde una política de `profiles`.
- **RLS decide qué filas; los privilegios de columna, qué campos.** En `profiles` el usuario solo puede `update (full_name, phone, avatar_url)`; `role`, `banned_at`, `email` cambian solo por funciones.
- **Reservas, líneas de reserva y cotizaciones no se escriben por la API**: se leen por RLS y se escriben por funciones `SECURITY DEFINER` que verifican quién llama (`claim_quote`, `acknowledge_booking`, `reject_booking`, `cancel_booking_by_client`, `admin_*`). Antes de esto, un cliente con su propia sesión podía pasar su reserva a `confirmed` sin pagar.
- **Las tablas que sí se escriben por la API se protegen también al insertar** con triggers: un proveedor nuevo nace `unsubmitted` y sin reputación; un documento nuevo nace `pending` y sin revisor; una reseña no cambia de reserva ni de autor.
- Los guards dejan pasar solo a `is_trusted_writer()` (sin petición —pg_cron, seed, migraciones—, el service role, un admin con permiso, o `is_system_context()`). **Nunca uses "`auth.uid()` es null" como señal de confianza**: también es cierto para `anon`.
- `anon` no escribe en ninguna tabla.
- **Acciones de plataforma** (suspender, recargar comisión) pasan por `is_system_context()`: un flag transaccional (`set_config('app.system', 'on', true)`) que solo levantan funciones `SECURITY DEFINER` del esquema.
- **Una función nueva nace cerrada**: nadie la ejecuta hasta que la migración haga `grant execute ... to authenticated` (o `anon`). Para lograrlo: `alter default privileges revoke execute on functions from public;` **sin** `in schema` (con `in schema` no le quita EXECUTE a PUBLIC).
- **Una política `for all` que llama a `current_provider_id()`, `is_admin()` o `admin_can()` lleva `to authenticated`.** `for all` también se aplica al leer, y si `anon` no puede ejecutar esas funciones, toda lectura pública de la tabla falla con "permission denied for function". En Eatopía esto dejó todas las páginas de servicio en 404 en producción. Al recrear una política, copia su `to …`.
- **Las extensiones viven en el esquema `extensions`**, no en `public` (PostGIS en `public` expone `spatial_ref_sys` con escritura para `anon` y no se le puede activar RLS). Toda función que las use declara `set search_path = public, extensions`.
- Registrar un pago o un reembolso (`record_provider_payment()`, `record_booking_refund()`) es solo del service role.
- `platform_flags` y `platform_schedule`: RLS sin políticas; se leen por función.

## Storage
- Fotos de servicios: bucket público para ver, pero la API solo deja leer/escribir la carpeta propia (`<provider_id>/...`). **Borrar exige poder leer**: sin política de select, `remove()` vuelve sin error y sin borrar.
- Documentos de proveedores, cuentas bancarias, documentos tributarios: bucket privado; solo el dueño y quien tenga el permiso.

## Aplicación
- **El rol se valida en el servidor**: RLS más la validación en el route handler o Server Action. Nunca el rol que viene del cliente.
- Zod en el borde de cada entrada (formularios, route handlers, webhooks), con el esquema en `packages/shared`.
- **La service role key nunca llega al navegador.** Solo en route handlers, webhooks, cron.
- `/admin` se protege en el middleware por rol **y** por RLS. Las dos.
- Toda ruta de cron exige `CRON_SECRET`.
- **Webhook de pagos:** valida la firma **antes** de leer el cuerpo, y nunca le cree al cuerpo ni a la URL de regreso: consulta el pago a la API con el access token.

## Datos personales
- Sin datos personales en URLs, en Sentry ni en analítica. La calle y la facturación nunca van en la URL (el checkout va por token).
- Sentry: sin tracing ni Replay, `sendDefaultPii: false`, y `beforeSend`/`beforeBreadcrumb` que quitan usuario, cookies, cabeceras, cuerpos, lo escrito en campos, la query de cada URL y el token del checkout; ocultan correos, teléfonos e identificadores tributarios (`scrubText()`/`scrubUrl()` en `packages/shared`, con pruebas). El navegador envía por una ruta propia (`tunnelRoute`) que reenvía solo el evento: la IP del visitante no llega a Sentry.
- Las cuentas de prueba (dominios de ejemplo) y las eliminadas no reciben correos: los rebotes dañan la reputación del remitente.

## Cabeceras (`next.config.ts`)
- `X-Frame-Options: DENY` y `frame-ancestors 'none'` (clickjacking en panel y admin), `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (el token del checkout va en la ruta), HSTS de dos años con subdominios, `Permissions-Policy` mínima.
- **La CSP va primero como `Content-Security-Policy-Report-Only`**, reportando a una ruta propia que solo escribe en el log. Cuando los avisos queden en silencio, se pasa a `Content-Security-Policy`. Todo origen externo nuevo (fotos, API) se agrega a la lista.

## Pruebas de seguridad
El banco SQL (`supabase/tests/`) prueba, por cada tabla: qué lee `anon`, qué lee un cliente, qué lee un proveedor de otro proveedor, y que las escrituras prohibidas fallan. Una política nueva sin su prueba no está lista.

## Profetopía: alumnos menores de edad

Muchos alumnos son menores, así que lo que sigue se suma a todo lo anterior. *(2026-12-20)*
- **Datos mínimos del alumno (`learners`):** nombre, nivel/curso, y si necesita NEE con una nota libre opcional. Sin RUT, sin colegio, sin foto, sin fecha de nacimiento.
- **NEE es dato sensible** (salud). La nota NEE la ve solo: la cuenta dueña del perfil, el profesor de una clase de ese alumno **desde `acknowledged` y hasta 30 días después de la clase**, y el equipo con `admin_can('support')`. Se expone por función, nunca por tabla.
- **Enlace de videollamada y dirección del espacio del profesor:** se leen por función, solo para la cuenta de la reserva y desde `acknowledged`.
- **Certificados del profesor** (cédula, título, inhabilidades con menores, antecedentes): bucket privado; los lee el dueño y quien tenga `admin_can('verification')`.
- **Sin chat directo profesor–cliente en el núcleo**: el contacto previo a la confirmación va por la plataforma. Si se agrega mensajería, se modera y no expone teléfonos ni correos.
- **Pendiente con abogado:** consentimiento del apoderado y tratamiento de datos de menores y NEE bajo la Ley 21.719 (ver `pendientes.md`).
