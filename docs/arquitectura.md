> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Arquitectura

## Stack (el de Eatopía, en producción)

| Capa | Tecnología | Por qué |
|---|---|---|
| Monorepo | Turborepo + pnpm | Caché de tareas, un solo `pnpm install` |
| Web | Next.js (App Router), TypeScript estricto, Tailwind v4 | Server Components: el catálogo se renderiza en el servidor y queda indexable |
| PWA | Manifest + service worker + Web Push (VAPID) | Reemplaza las apps nativas: se instala, notifica |
| Lógica compartida | `packages/shared` | Funciones puras con pruebas, esquemas Zod, estados, precios |
| Tipos de BD | `packages/db` | Generados del esquema (`pnpm db:types`) |
| Base | PostgreSQL en Supabase + btree_gist (+ PostGIS y pg_trgm si hace falta) | La búsqueda cruza geografía, calendario y requisitos en una consulta |
| Auth | Supabase Auth, **Google como método principal**, correo de respaldo | El cliente entra recién para pagar: tiene que ser un toque |
| Archivos | Supabase Storage | Fotos públicas; documentos de proveedores en bucket privado |
| Tiempo real | Supabase Realtime | Bandeja del proveedor y campana sin recargar |
| Pagos | Mercado Pago Checkout Pro (Latam) o Stripe Checkout | REST sin SDK, respuestas validadas con Zod |
| Correo | Resend | Transaccionales |
| Programados | pg_cron (+ pg_net) y Vercel Cron | Ver abajo |
| Hosting | Vercel | Funciones en la región más cercana a la base |
| Errores | Sentry, sin datos personales | |
| Pruebas | Vitest + Playwright + banco SQL propio (`supabase/tests`) | |

Si el usuario pide otro stack, dile qué pierde (la mayoría de las referencias asumen Postgres con RLS) y decidan juntos. No lo cambies por tu cuenta.

## Estructura

```
<proyecto>/
├── CLAUDE.md
├── docs/                  # una decisión por área, con fecha y motivo
├── apps/web/src/app/
│   ├── (public)/          # inicio, búsqueda, páginas de proveedor y servicio
│   ├── (app)/             # cliente (/cuenta) y proveedor (/panel), con sesión
│   ├── admin/             # equipo, con rol admin
│   └── api/               # webhooks y rutas de cron
├── packages/shared/       # lógica de negocio pura + pruebas
├── packages/db/           # tipos generados
└── supabase/{migrations,tests,functions,seed.sql}
```

## Decisiones (no las revisites sin motivo nuevo)

- **Una sola aplicación.** El panel del equipo vive en `/admin` dentro de la misma app, protegido por rol en el middleware **y** por RLS. La frontera de seguridad real es RLS; separar el admin en otra app no compra seguridad, solo trabajo.
- **`packages/shared` tiene la lógica de negocio**, nunca los componentes. La consumen páginas, route handlers, admin y Edge Functions. No hace falta un `packages/ui` con un solo consumidor.
- **PWA, no apps nativas.** En iOS el push solo funciona con la app instalada: el correo es el canal garantizado.
- **Una cuenta, un rol activo.** `profiles.role` es el modo activo (`client`, `provider`, `admin`). Una persona puede ser proveedor y cliente y cambia de modo con una función; nunca entra ni sale de `admin` por ahí. Lo que es de la cuenta no depende del modo (un proveedor en modo cliente sigue recibiendo reservas). Nadie reserva sus propios servicios (trigger).
- **Renderizado:** páginas públicas de proveedores y servicios con ISR (rápidas, indexables, son la captación gratis); la búsqueda, un Server Component que llama a una sola función SQL (`search_offerings()`); checkout, panel y admin, dinámicos con sesión. `'use client'` solo con interactividad real.
- **Ubicación sin mapas al principio.** La unidad es la comuna/barrio/código postal y su centroide; un autocompletado de direcciones (Mapbox) puede sugerir, pero no se guardan sus coordenadas. Un mapa se agrega después si el nicho lo pide.

## Trabajos programados

- **pg_cron** para lo que es de base de datos y debe correr aunque la web esté caída: vencer checkouts (cada 5 min), penalizar confirmaciones vencidas (cada hora), cerrar servicios terminados (cada 15 min), limpiar cotizaciones y contadores (diario).
- **pg_cron + pg_net** para disparar el envío de push y correo cada minuto contra una ruta de la web (`/api/cron/push`, `/api/cron/email`): el plan gratis de Vercel corre un cron una vez al día.
- **Vercel Cron** para lo que sale a internet y no es urgente.
- **Toda ruta de cron exige `CRON_SECRET`**, guardado también en Vault del lado de la base.

## Abuso

- La única escritura sin sesión es crear la cotización. Que la ejecute **solo el service role**, desde una Server Action, después de un límite por IP (ej. 20 por hora, 100 por día). La IP no se guarda: llega como HMAC.
- Contadores en una tabla `rate_limit_hits` con ventanas fijas (sin Redis). Límites en `packages/shared/src/rate-limits.ts`, comparados con el SQL en `sql-parity.test.ts`.
- El chat de soporte también lleva límite (Eatopía: 30 mensajes por hora).

## Ambientes

| | Producción | Pruebas |
|---|---|---|
| Dirección | dominio propio | `<proyecto>.vercel.app` |
| Supabase | proyecto propio, sin seed | proyecto propio, con seed y cuentas de prueba |
| Pagos | reales | modo de prueba + **pago simulado** |
| `robots.txt` | abierto | cierra todo (Google no indexa proveedores ficticios) |
| Correos | salen | apagados (los trabajos de correo desactivados); vista previa en `/api/email/preview` |

**Pago simulado:** una función `simulate_booking_payment()` confirma una reserva propia sin cobrar, con dos candados: el botón solo existe en modo de prueba (`ENABLE_TEST_MODE=true`) y la base exige `platform_flags.simulated_payments = true`. En producción se apaga apenas se aplican las migraciones.

**Flujo de publicación** (el que usa el dueño de Eatopía):
1. Se hace y prueba en local; la migración se aplica **solo en pruebas**; se publica **solo en pruebas**.
2. El usuario lo revisa en el sitio de pruebas, en su teléfono.
3. Con su "súbelo a producción": commit, migración en producción, mismo código en producción.

Producción no se queda muy atrás: lo aprobado sube apenas se aprueba. Si una publicación falla, Instant Rollback de Vercel; **una migración no se deshace**, se corrige con otra nueva. Un error que bloquea clientes en producción se puede arreglar directo en los dos, avisando antes. Lo que solo se prueba de verdad en producción (cobro y reembolso reales, correos a direcciones reales) se avisa y se prueba con un monto chico que se reembolsa.

## Antes de abrir al público
- Supabase Pro: el plan gratis se pausa tras 7 días sin actividad y no tiene respaldos.
- Dominio propio para el login (`auth.<dominio>`, complemento de Supabase Pro): sin él la pantalla de Google muestra `<ref>.supabase.co`.
- Marca verificada en Google Cloud (nombre, logo, dominio en Search Console, Privacidad y Términos).
- Sentry con datos personales limpiados (ver `seguridad.md`).

## Profetopía

- **Ubicación:** la unidad es la comuna. Solo importa para la modalidad `at_client` (cobertura del profesor) y para mostrar dónde está el espacio del profesor en `at_provider` (comuna pública; dirección exacta desde `acknowledged`). Las clases online no tienen ubicación. *(2026-12-20, ficha aprobada)*
- **Trabajos programados extra:** vencimiento de certificados (inhabilidades y antecedentes, 12 meses) diario → aviso al profesor 30 días antes y fuera del catálogo al vencer. *(2026-12-20, supuesto de la ficha)*
- **Videollamada:** el profesor pega su propio enlace (Meet, Zoom). Sin integración con proveedores de video en el núcleo. *(2026-12-20, supuesto: menos piezas; se revisa si hace falta)*

### Ambientes reales (2026-12-20)
- **Pruebas:** Vercel `profetopia-pruebas` (equipo JQG) → https://profetopia-pruebas.vercel.app; Supabase `profetopia-pruebas`, ref `bcbxaydjhnfwiakeokpf`, región sa-east-1 (São Paulo, la más cercana a Chile), en la organización gratis de la cuenta jorgequezadaappstore.
- Para liberar el cupo de 2 proyectos gratis se **pausó** (no se borró) el proyecto "jorgequezadaappstore@gmail.com's Project" (us-west-2), por decisión del usuario. Se puede reanudar hasta por 1 año.
- La contraseña de la base la generó Supabase y no quedó guardada; si hace falta, se cambia en Project Settings → Database. Nunca va al repo (es público).
- Al crear el proyecto se activó "RLS automático en tablas nuevas" y se dejó apagado "acceso automático de la API a tablas nuevas": los permisos se dan explícitamente en cada migración (`seguridad.md`).
- **Producción:** sin crear. Antes de abrir: organización Pro (el plan gratis se pausa tras 7 días sin uso y no tiene respaldos).

### Demo navegable (2026-12-20, pedido del usuario)
- `apps/demo` es una app Next.js aparte, de **solo lectura**, publicada en el proyecto de Vercel `profetopia-demo` → https://profetopia-demo.vercel.app. Sirve para mostrar la búsqueda real antes de que existan las pantallas de la Fase 3.
- Llama a `search_offerings` y lee `areas` por la API REST de Supabase con la clave publicable: solo puede lo que `anon` puede (verificado en el banco SQL). No reserva ni escribe nada.
- Estilo "cuaderno escolar" (papel crema, tinta azul, destacador amarillo; Fraunces + Atkinson Hyperlegible), elegido por el usuario **solo para la demo**; la marca real se decide en la Fase 3.
- Usa chips (radios nativos ocultos) en vez de `select` y `type=date`: cumple la convención de no usar controles nativos de fecha ni listas.
- `noindex` por cabecera y metadatos: los profesores son ficticios.
- Cada push a `main` despliega los dos proyectos de Vercel (pruebas y demo). Cuando la web real tenga la búsqueda (Fase 3), la demo se puede archivar.


## Interfaz: el cuaderno (2026-12-21/22)

- Dirección elegida por el usuario: **cuaderno escolar, moderno**, con la estructura de inicio de Eatopía (portada en dos columnas, clases publicadas, cómo funciona, modalidades, garantías, para profes, preguntas frecuentes). El usuario pidió que el cuaderno sea "disruptivo".
- `components/notebook.tsx`: formulario en hojas apiladas, **de alto fijo** (el de la hoja más alta, medido sin estirar; botones siempre abajo; franja de notas reservada), para que la página no se mueva al elegir ni al dar vuelta la hoja (pedido del usuario, 2026-12-22). Sin pestañas de separador (las quitó el usuario). La hoja gira hacia la espiral con dos caras (`.sheet-back`) y proyecta sombra; lo elegido se encierra con un trazo de tinta (`InkLoop`, SVG con `pathLength=1`); lo respondido se escribe a mano en el margen (Caveat); pestañas de separador. Todo se apaga con `prefers-reduced-motion`.
- Búsqueda → resultados con React `<ViewTransition name="cuaderno-busqueda">` (React 19.3 + Next 16): `/buscar` exporta `instant = false` y no tiene `loading.tsx`, para que la navegación espere los resultados y el cuaderno se transforme en el resumen.
- Documentos del profesor: el navegador sube directo a Storage (Vercel limita el cuerpo a 4,5 MB) y después una Server Action registra la fila; RLS de `storage.objects` limita la carpeta.
- El cliente de Supabase del servidor llama `connection()`: supabase-js lee la hora y, con Cache Components, eso no se puede prerenderizar.
- Supabase de pruebas: **confirmación de correo apagada** (2026-12-22, pedido del usuario) para poder crear cuentas sin correo. En producción se vuelve a encender.
- Controles compactos (`components/pickers.tsx`, 2026-12-22): fila deslizable (materia, día, hora), selector segmentado (nivel, modalidad, duración), contador (alumnos), interruptor (NEE) y comuna en una hoja con buscador (`<dialog>`), inactiva en online. Por dentro siguen siendo radios y casillas nativas.
- Materia y nivel escritos en la hoja (`WrittenChoice`, 2026-12-21, pedido del usuario): sin caja de campo, en letra manuscrita, apoyados en los renglones (un hook corre el bloque para que cada fila caiga en una línea de 32 px). La elegida se encierra con uno de 3 círculos a mano que se turnan en orden. En el cuaderno, Lenguaje, Historia y Ciencias se anotan en corto para que quepan. Hay 30 círculos a mano (unos quedan abiertos, otros se pasan del cierre, otros rematan con colita); cada vez que se elige algo le toca uno al azar, nunca el mismo que tenía (2026-12-21, pedido del usuario). Al cargar, lo ya elegido lleva el primero, para que servidor y navegador coincidan. La hoja 2 (modalidad, alumnos 1 a 5, duración) usa el mismo formato; la comuna se escribe igual y al tocarla abre el buscador. El selector segmentado y el contador se quitaron. La hoja 3 (2026-12-22, elegido por el usuario entre 5 maquetas de fecha y 5 de hora): la fecha es un post-it por mes (2026-12-22: al avanzar de mes la hoja se dobla hacia arriba y al retroceder baja la anterior; 6 semanas fijas para que no cambie de alto; lo pasado tachado; se puede elegir hasta 90 días, el horizonte de 3 meses; el día elegido viaja en un campo oculto si su mes no está a la vista) y la hora un reloj a mano (9 a 20 alrededor de la esfera, la aguja se traza hasta la elegida; en el documento van en orden del día para que las flechas del teclado lo recorran). Se quitó la fila deslizable.
- Foto del profesor (2026-12-22, pedido del usuario): bucket **público** `provider-photos` (2 MB, JPG/PNG/WEBP), columna `providers.photo_path` con CHECK de carpeta propia; el navegador recorta en cuadrado y achica a 640 px WEBP antes de subir. Se muestra con `next/image` (solo ese bucket en `remotePatterns`). Sin foto: iniciales sobre papel de color. **No se inventan fotos de personas** para los profes del seed (regla antislop R-23/R-38): muestran iniciales hasta que suban la suya.
