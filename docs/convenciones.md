> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Interfaz móvil

Cada pantalla se diseña para un teléfono y después se expande. El proveedor la usa parado, con una mano; el cliente, desde el celular. **Si no se usa con una mano, no está lista.** Revísala en un teléfono real (o emulado en el navegador) antes de darla por terminada.

## La página no se mueve sola
- **Nunca se desplaza de lado:** `overflow-x: hidden` en `html`, `overflow-x: clip` en `body` (no rompe los `sticky`), y en pantallas táctiles `overscroll-behavior-x: none` (en el computador el gesto de dos dedos es "atrás", déjalo).
- **No rebota** arriba ni abajo en táctil (`overscroll-behavior-y: none` en `html`): en iPhone el rebote arrastraba las barras fijas.
- **No se acerca con los dedos:** `maximumScale: 1`, `userScalable: false` en el viewport (Android) y `touch-action: pan-x pan-y` en `html` (iOS ignora el viewport). Como iOS igual acerca, un componente global cancela `gesturestart/gesturechange/gestureend` y los movimientos de dos dedos que escalan, salvo dentro de lo marcado (`data-own-pinch`, ej. un mapa).
- El anillo de foco en táctil solo después de una tecla Tab (iOS dibujaba un cuadro de color tras un toque).

## Formularios
- **El título va dentro del campo** (componente `Field`): vacío se lee el título; con valor, desaparece y el valor queda al centro. Acorta los formularios a la mitad.
- **Ningún control nativo de fecha, hora ni `select`:** se ven distinto en cada teléfono y algunos no muestran nada. Componentes propios:
  - `DatePicker`: calendario del mes (lunes primero), siempre seis semanas de alto (el borde no salta), meses que se deslizan como carrusel, un día se elige con un toque; acepta `min`/`max`, `clearable` y `name` (input oculto).
  - `TimePicker`: rueda de hora y minutos de a 15, con AM/PM si el país lo usa; el botón dice la hora elegida.
  - `OptionPicker`: toda lista, con buscador desde 12 opciones.
  - En el teléfono se abren como **hoja desde abajo** que se cierra arrastrando la línea de arriba (pasado un cuarto o con un tirón), tocando fuera o con Esc, siempre con la misma animación; mientras está abierta, la página de atrás no se mueve.
- **Teclado numérico propio en el teléfono.** El del sistema empuja la página. Todo campo con `inputMode` numeric o tel abre un teclado del sitio fijo abajo (1–9, 0, borrar): se cierra tocando fuera o arrastrando. El campo queda `readOnly` en táctil (el teclado de Samsung ignora `inputMode="none"` y abría los dos); las teclas escriben siempre al final (iOS dejaba el cursor al inicio: "35.000" + 5 = "535.000"); despachan eventos `input` para que los formularios no cambien; el teclado nunca tapa el campo.
- **Cambios sin guardar:** todo formulario de edición compara lo que tiene con lo cargado; al salir con cambios pregunta **Guardar · Descartar · Seguir editando** (también con "atrás", usando una entrada extra en el historial). Un control sin `name` deja su valor en un `input` oculto para entrar en la comparación.
- **Guardado automático** solo donde guardar a medias no publica algo roto (horario, cobertura, interruptores). Precios y servicios nuevos llevan botón Guardar.
- Zod en el cliente y en el servidor, con el mismo esquema de `packages/shared`.

## Textos
- Idioma y variante del país del usuario (Eatopía: español de Chile). Identificadores de código en inglés.
- **Explicaciones en un (i)**, no en párrafos; lo que depende del estado va a la vista. Todo aviso lleva al lugar que lo resuelve.
- Nombres consistentes en todo el sitio, definidos una vez en `packages/shared` (ej. cómo se llama el traslado, "Notificaciones" y no "Avisos", cómo se muestra el nombre del proveedor: "Ana S.").
- El cliente y el proveedor pueden leer palabras distintas para lo mismo (Eatopía: el cliente lee "invitados", el chef "comensales"). Decídelo en la ficha.
- **Si cambia una regla de negocio que aparece en un texto, cambia el texto:** Términos, Privacidad, Condiciones para proveedores (con versión que el proveedor acepta), preguntas frecuentes, página de captación de proveedores.

## Navegación de la app instalada
- Barra de pestañas abajo para cliente y proveedor (lo que se toca con el pulgar).
- Botón principal siempre visible al pie en los pasos de reserva.
- Rutas nuevas en la raíz → lista de enlaces reservados.

## Animaciones
SVG a mano y CSS, sin librerías; solo `transform` y `opacity`; respetan `prefers-reduced-motion`; nunca retrasan una acción.

## En el computador
Cada franja del inicio cabe en una pantalla de notebook (≈1536×743 con escala de Windows 125%): una variante para pantallas bajas reduce solo los márgenes.

## Rendimiento
Lighthouse móvil ≥ 80 en inicio, búsqueda, proveedor y servicio; CLS 0. El cliente de Supabase del encabezado público se carga después de pintar. El service worker es conservador: solo estáticos y la página `/offline`, nunca páginas con datos.

## Profetopía

- Textos en español de Chile. El cliente lee "profesor/a", "alumno/a", "clase"; el profesor lee "apoderado/a", "alumno/a", "clase". Nombres de materias y niveles definidos una sola vez en `packages/shared` (lista cerrada, igual en SQL). *(2026-12-20)*
- Modalidad siempre con el mismo nombre en todo el sitio: **Online · A domicilio · Donde el profe**. *(2026-12-20, supuesto: revisar redacción)*
- En el checkout, si la clase empieza en 48 h o menos, un aviso visible (no en un (i)) dice que no tiene reembolso. *(2026-12-20, política de cancelación aprobada)*
- **Logo** *(2026-12-22, propuesto, falta el visto bueno del usuario)*: un lápiz y el círculo de la nota forman la "p", con un 7 adentro (la nota máxima). Sigue la idea de Glamtopía: un objeto del oficio que dibuja la inicial, con el amarillo como único acento. El 7 va en azul, nunca en rojo: el rojo es para notas bajo 4,0. Sobre fondo claro se usa `components/logo.tsx` o `public/logo.svg`; en íconos, la versión blanca sobre azul (`app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/icon-*.png`), con trazo más grueso para que se lea a 16 px.
