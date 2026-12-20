> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Lecciones (errores que ya pasaron en Eatopía)

Repásalo antes de cada migración y cada publicación. Cada línea costó un incidente o una tarde.

## Base de datos
- **Política `for all` sin `to authenticated`** que llama a una función que `anon` no puede ejecutar → todas las lecturas públicas fallan ("permission denied for function"). Dejó todas las páginas de servicio en 404 en producción. Al recrear una política, copia su `to …`.
- **Guard con "`auth.uid()` es null"** para dejar pasar al sistema → también deja pasar a `anon`. Usa `is_trusted_writer()`.
- **Reservas escribibles por la API** → un cliente pasó su reserva a `confirmed` sin pagar. Solo funciones `SECURITY DEFINER`.
- **Extensión en `public`** → `spatial_ref_sys` expuesta con escritura para `anon`. Extensiones en `extensions` y `search_path = public, extensions` en las funciones que las usan (si no, fallan recién al llamarlas).
- **`alter default privileges in schema public revoke execute ... from public`** no hace nada para PUBLIC: va sin `in schema`.
- **Storage sin política de select** → `remove()` vuelve sin error y sin borrar. Quedaron fotos huérfanas.
- **Validar solo en la app** → dos pestañas o un script se saltan la regla. Lo que importa va en restricciones y triggers.
- **Mensajes de error de funciones con arrays** mal formados ("malformed array literal") se descubren solo probando cada rama: el banco SQL prueba los mensajes de rechazo, no solo el caso feliz.
- **Una migración aplicada no se edita.** Para corregir, otra nueva.

## Dinero
- **Normalizar la nota sobre 0–5** → un proveedor mediocre con comisión alta le ganaba a uno excelente. Normaliza sobre 3–5.
- **Ordenar por la tasa efectiva** → un recargo por castigo hacía subir en el catálogo. Ordena por la puja.
- **`0` y `NULL` en el arriendo** son distintos: "lleva gratis" vs "no lleva".
- **Datos de facturación leídos en vivo** → la factura de una reserva vieja cambiaba si el cliente editaba su perfil. Cópialos a la reserva.
- **Cancelar automáticamente cuando el proveedor no responde** → el cliente pagó y el servicio puede estar a semanas: no se cancela, se marca y se llama.
- **No retener el horario durante el checkout** → dos clientes pagan el mismo horario.
- **Dos pestañas pagan la misma reserva** → pago sobrante que debe reembolsarse solo.
- **El impuesto sobre la comisión vs sobre la venta** cambia quién paga qué según el documento del proveedor. Se decidió con contador y se guardó el modelo en cada reserva.

## Pagos
- Mercado Pago no tiene webhook ni "Volver al sitio" con `http://localhost`: en local se prueba abriendo a mano la ruta de regreso.
- El regreso y el webhook pueden llegar en cualquier orden y repetidos: una sola función idempotente por id de pago, bajo lock de la reserva.
- Sin la service role key en el servidor, el cliente queda en "verificando" para siempre.

## Interfaz en teléfonos reales
- iPhone arrastraba la página de lado → `overflow-x` en `html` y `body`.
- iPhone acercaba con dos dedos aunque el viewport lo prohibiera → cancelar eventos `gesture*`.
- El rebote de iOS se llevaba las barras fijas → `overscroll-behavior-y: none`.
- El teclado de Samsung ignoraba `inputMode="none"` y abría dos teclados → campo `readOnly` + teclado propio.
- iOS dejaba el cursor al inicio de un campo de solo lectura → las teclas escriben siempre al final.
- El teclado tapaba el campo del teléfono en el registro → la página gana abajo el alto del teclado.
- Selector de fecha nativo distinto en cada teléfono, sin ícono en algunos → componentes propios.
- En un notebook con escala 125% el botón principal del inicio quedaba cortado → variante para pantallas bajas.

## Notificaciones
- Push en iPhone solo con la PWA instalada → el correo es obligatorio para todo lo que tiene plazo.
- Vercel gratis corre un cron al día → pg_cron + pg_net dispara el envío cada minuto.
- Correos a cuentas de prueba rebotaban → filtrar dominios de prueba antes de enviar.
- Un correo diseñado que fallaba al armarse se perdía → siempre hay un correo simple de respaldo.

## Next.js, SEO y despliegue
- **Un 404 de una página con `loading.tsx` responde 200** (la respuesta ya salió cuando llega `notFound()`). Lo que la saca de Google es el `noindex` de la página 404; una prueba E2E lo comprueba.
- El sitio de pruebas indexado mostraba proveedores ficticios en Google → `robots.txt` cierra todo en modo de prueba.
- El plan gratis de Supabase se pausa tras 7 días sin actividad y no tiene respaldos → Pro antes de tener clientes.
- La pantalla de Google mostraba `<ref>.supabase.co` → dominio propio de auth (requiere Pro).
- Un proveedor tomó como enlace una ruta del sitio → lista de enlaces reservados en TS y SQL.
- Un proveedor se registró con nombre de marca → el nombre público se revisa en la verificación.
- Tokens públicos de terceros (Mapbox) → restringidos a los dominios del sitio y rotados si se publicó el de por defecto.
