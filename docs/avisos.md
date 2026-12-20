> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Notificaciones, push y correo

## Un aviso, tres canales
Todo aviso se escribe una sola vez en `notifications` (tipo, destinatario, texto, enlace, `booking_id`) por una función o un trigger, y de ahí sale a:
1. **La campana** dentro de la app (Supabase Realtime, sin recargar) y la pantalla `/notificaciones`.
2. **Web Push** (VAPID) a cada dispositivo suscrito.
3. **Correo** (Resend).

`pushed_at` y `emailed_at` marcan lo tomado por cada canal. Así ningún aviso se pierde por un canal caído.

## Por qué el correo es obligatorio
En iPhone el push solo funciona si la PWA está instalada en la pantalla de inicio. **Nada con plazo depende solo del push.** El proveedor ve una invitación explícita a instalar la app durante su registro, pero el correo sigue siendo el canal garantizado.

**Regla de Eatopía, "primero el push, el correo de respaldo":** quien no tiene push en ningún dispositivo recibe el correo al minuto; quien tiene push recibe el push y el correo **30 minutos después, si el aviso sigue sin leer**. Tocar el push lo marca leído (el service worker llama a una ruta con la sesión). Los avisos al equipo llevan correo inmediato. Una sola función SQL decide cuándo toca el correo (`notification_email_due()`).

## El envío
- pg_cron cada minuto: si hay avisos pendientes, llama por `pg_net` a `/api/cron/push` y `/api/cron/email` con `CRON_SECRET`.
- La ruta **toma** un lote (`claim_email_notifications()`), lo manda a Resend en un solo lote con clave de idempotencia y, si falla, lo **devuelve** (`release_email_notifications()`) para el minuto siguiente.
- Sin `RESEND_API_KEY` no se toma nada: los avisos esperan (hasta un día).
- Cuentas de prueba y eliminadas: se marcan sin enviar (los rebotes dañan la reputación del dominio).
- En el ambiente de pruebas el trabajo de correo está **desactivado**; se prueba con la vista previa.

## Avisos mínimos de un marketplace
| Momento | Para | Canal |
|---|---|---|
| Reserva pagada | proveedor (con plazo para confirmar) | campana + push + correo |
| Reserva confirmada por el proveedor | cliente | todos |
| Faltan 6 h para el plazo de confirmar | proveedor | todos |
| Rechazo / cancelación / reembolso | cliente y proveedor | todos |
| Servicio de mañana (desde las 10:00 del día anterior) | cliente y proveedor | todos |
| Saldo por pagar / pagado (si hay abono) | cliente / proveedor | todos |
| "¿Cómo estuvo?" tras completar | cliente | correo con 5 estrellas-enlace |
| Verificación aprobada / documento rechazado | proveedor | todos |
| Transferencia hecha | proveedor | todos |
| Cosas para el equipo (`team_*`) | equipo | campana + correo inmediato |
| Bienvenida, checkout abandonado, búsqueda sin reservar | cliente | campana + correo, sin push (marketing suave) |

Recordatorios con hora los escribe una función programada (cada 15 min), una vez por reserva y persona.

## Correos
- Que se vean bien en el 99% de los programas: tablas con estilos en línea, nada importante solo en una imagen, sin JavaScript, menos de 102 KB (Gmail corta).
- Un kit (`lib/email/kit.ts`: encabezado con logo, tarjeta, botón con el color de marca) y una plantilla por tipo. Tono cercano en lo feliz; claro y sin bromas en lo serio (rechazo, cancelación, disputa, plazo).
- **Si falta un dato o algo falla al armar un correo diseñado, sale el correo simple** con el título y el texto del aviso: un correo nunca se pierde por el diseño.
- Todo enlace sale de `siteUrl()` y, sin sesión, pasa por `/ingresar?next=…`.
- Remitente `avisos@<dominio>` con respuesta a `hola@<dominio>`; dominio verificado en Resend (SPF, DKIM, DMARC); sin seguimiento de aperturas ni clics.
- Vista previa en `/api/email/preview`, solo en modo de prueba.
- Una imagen dinámica (cuenta regresiva del plazo) se puede dibujar con `next/og` al abrir el correo; su URL no lleva datos de la reserva.

## Push
- Service worker que recibe el push y abre el enlace del aviso.
- Suscripciones por dispositivo en `push_subscriptions`; las que responden 404/410 se borran.
- Pantalla de Notificaciones para activar el push en este dispositivo, con la explicación de iPhone (instalar primero).

## Profetopía: avisos propios
| Momento | Para | Canal |
|---|---|---|
| Clase pagada (plazo: 12 h o el inicio) | profesor | todos; si la clase es en menos de 12 h, correo inmediato aunque tenga push |
| Faltan 2 h para el plazo de confirmar *(supuesto)* | profesor | todos |
| Clase de mañana (desde las 10:00 del día anterior) | cliente y profesor | todos |
| 1 h antes de una clase online, con el enlace *(supuesto)* | cliente | todos |
| Faltan 48 h: último momento para cancelar con reembolso *(supuesto)* | cliente | campana + correo |
| Certificado por vencer (30 días) / vencido | profesor | todos |

Los recordatorios con hora se escriben una vez por reserva y persona. *(2026-12-20)*
