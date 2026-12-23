# Ficha del nicho — Profetopía

> Armada a partir de la entrevista y **aprobada por el usuario el 2026-12-20**.
> Lo marcado como *(supuesto)* lo propuse yo con el valor de Eatopía o el más simple: revísalo.

## Qué es
- **País / moneda / impuesto:** Chile, Santiago como ciudad de partida. CLP enteros (`_clp`). IVA 19% incluido en el precio publicado *(supuesto: falta confirmarlo con el contador; ver "Pendiente con el contador")*. Zona `America/Santiago`.
- **Dominio:** profetopia.cl *(supuesto: falta revisar si está disponible)*.
- **Proveedor:** profesor o profesora particular, **persona natural, siempre titulado**. Vale un título de pedagogía o un título profesional afín a la materia que enseña (ej. ingeniería para Matemática). El perfil muestra cuál es.
- **Unidad de venta (las cuatro):**
  1. **Clase individual:** 1 alumno, duración de 60, 90 o 120 min *(supuesto)*, precio por hora.
  2. **Clase para grupo pequeño:** de 2 a 5 alumnos que llegan juntos (tope subido de 4 a 5 el 2026-12-21, pedido del usuario), con precio por alumno y tramos (más alumnos, menos por alumno).
  3. **Paquete de clases:** N clases prepagadas con descuento, que se agendan de a una.
  4. **Curso grupal con cupos:** ej. preu PAES Matemática, con N cupos y varias sesiones en fechas fijas.
- **Dónde ocurre:** online (enlace de videollamada) o presencial. Para lo presencial, cada profesor declara si va a domicilio (con las comunas que cubre), si recibe en su espacio, o las dos cosas.
  - Enlace de videollamada: lo pega el profesor (Meet, Zoom) y se ve solo desde `acknowledged` *(supuesto)*.
  - Dirección del espacio del profesor: antes de reservar solo se muestra la comuna; la dirección exacta se ve desde `acknowledged`. Es la casa de una persona *(supuesto)*.
- **Cliente:** personas, sin empresas ni colegios por ahora. Una **cuenta** (apoderado o alumno adulto) paga y tiene uno o más **perfiles de alumno**: nombre, curso o nivel y, si se quiere, NEE. Un alumno adulto es su propio perfil.

## Búsqueda y reserva
- **Parámetros de búsqueda:** materia, nivel (básica / media / PAES / universidad), modalidad (online / a domicilio / en el espacio del profesor), comuna (solo si es presencial), fecha y hora, duración, número de alumnos (1–5).
- **Filtro de elegibilidad:** experiencia en NEE. La solicitud dice "necesita NEE" y el profesor declara que tiene esa experiencia; si no calza, no se le ofrece al cliente, y la base rechaza una reserva forzada. Es el equivalente de los "requisitos del lugar" de Eatopía. Que el profesor sea titulado no se filtra: lo son todos.
- **Capacidad:** franjas que no se superponen, más un margen entre clases que fija cada profesor (ej. 0 min online, 30–60 min si se traslada). Los cursos grupales bloquean la agenda en sus sesiones. *(supuesto: respuesta no enviada; elegí la recomendada)*
- **Anticipación mínima:** 24 h, configurable por profesor. **Horizonte:** 3 meses. *(supuesto)*
- **Confirmación:** el pago confirma la clase. El profesor tiene **12 h o hasta el inicio de la clase, lo que ocurra primero**, para acusar recibo. Si rechaza o no responde, se le penaliza según su reputación y se avisa al equipo, pero la reserva **no se cancela sola**. *(supuesto: respuesta no enviada; elegí la recomendada)*

## Dinero
- **Precio:** cada profesor fija un **valor por hora online** y otro **presencial**, con el traslado incluido en el presencial y sin cargo aparte. El valor presencial es el mismo a domicilio que en su espacio *(supuesto)*. Para el grupo pequeño hay tramos por alumno, y los paquetes y cursos tienen su propio precio total.
- **Comisión:** "puja" como en Eatopía: el profesor elige entre 15% y 30% del valor sin IVA, y quien parte lo hace en 20%.
- **Posicionamiento:** 65% calificación (normalizada sobre 4,0–7,0 en la escala de notas 1–7; sin reseñas cuenta 5,5; ver reglas-de-negocio) y 35% puja. *(supuesto: valor de Eatopía)*
- **Venta e impuestos:** **Profetopía vende la clase completa** al apoderado con su documento y le paga al profesor contra su boleta de honorarios.
- **Cobro:** 100% al reservar; los paquetes y cursos también se pagan completos. Medio de pago: **Mercado Pago**.
- **Pago al profesor:** por transferencia los martes y viernes, con la boleta aprobada por el equipo. *(supuesto: valor de Eatopía)*
- **Cancelación:**

  | Momento | Qué pasa |
  |---|---|
  | Cliente, más de 48 h antes | 100% devuelto, o reagendar sin costo |
  | Cliente, 48 h o menos | Sin devolución: el profesor recibe su parte como si hubiera hecho la clase |
  | Cancela o no llega el profesor | 100% al cliente + penalización que elige el equipo |

  Ojo: una clase reservada con menos de 48 h de anticipación nace sin reembolso, y el checkout tiene que decirlo antes de pagar.

## Confianza y crecimiento
- **Verificación (el equipo aprueba cada documento o lo rechaza con un motivo de una lista cerrada):**
  - cédula por ambos lados, foto de perfil, nombre real;
  - título (pedagogía o afín); el equipo aprueba qué materias puede publicar según ese título;
  - **certificado de inhabilidades para trabajar con menores de edad;**
  - **certificado de antecedentes.**

  Los dos certificados se renuevan cada 12 meses; si uno vence, el profesor deja de aparecer en la búsqueda *(supuesto)*.
- **Reseñas:** solo la escribe la cuenta que pagó una clase completada. Como las clases se repiten, la reseña es **una por cuenta y profesor**, y se puede actualizar hasta 30 días después de la última clase completada. El profesor no la responde ni la edita *(supuesto: adaptado de Eatopía)*.
- **Lanzamiento:** 7% de comisión en las primeras 3 clases de cada profesor, durante sus primeros 3 meses. Nadie reserva antes de la apertura. **Fecha de apertura:** por definir.
- **Marca:** logo propuesto el 2026-12-22 (el lápiz y el círculo de la nota forman la "p", con un 7; ver `docs/convenciones.md`). Tono: cercano y claro; serio en temas de seguridad de menores y dinero *(supuesto)*.

## Tabla de nombres

| Eatopía | Código | Lo que lee el cliente | Lo que lee el profesor |
|---|---|---|---|
| chef | `provider` | profesor/a | tú / tu perfil |
| menú | `offering` | clase (materia + nivel + modalidad) | tu clase |
| parámetros del evento | `request` | lo que buscas | solicitud |
| comensales | `party_size` | alumnos (1–5) | alumnos |
| cliente | `client` (cuenta que paga) | tu cuenta | apoderado/a |
| *(nuevo)* | `learner` (perfil de alumno) | alumno/a | alumno/a |
| equipamiento de cocina | `required_features` / `provider_features` | necesita NEE | experiencia NEE |
| comuna + traslado | `coverage_area` (sin `travel_fee`) | comuna | comunas donde vas |
| *(nuevo)* | `modality` (`online` / `at_client` / `at_provider`) | online / a domicilio / donde el profe | modalidad |
| cotización | `quote` | cotización | — |
| reserva | `booking` | clase reservada | clase |
| confirmar recepción | `acknowledge` | — | confirmar |
| *(nuevo)* | `package` + `package_credit` | paquete de clases | paquete |
| *(nuevo)* | `course` + `course_session` + seat | curso | curso |

## Cómo se arma por dentro: propuesta
Las cuatro unidades no cuestan lo mismo de construir:
- **La clase individual y la de grupo pequeño** ocupan una franja del profesor, así que entran en el núcleo de Eatopía (una restricción `EXCLUDE` y tramos por tamaño del grupo).
- **El paquete** agrega créditos prepagados, y cada clase consume uno; además obliga a decidir qué pasa con una cancelación o un reembolso parcial.
- **El curso con cupos** no puede usar `EXCLUDE`: necesita sesiones con capacidad y un bloqueo por cupo.

**Propuesta:** las Fases 1–5 llegan con la clase individual y la de grupo pequeño, de punta a punta y con pagos reales en pruebas. Paquetes y cursos van en una fase propia después, sobre un núcleo que ya funciona. El esquema deja preparado su lugar desde el principio (`booking.package_credit_id` y `booking.course_seat_id` opcionales).

## Supuestos a revisar
Están marcados *(supuesto)* arriba. Los que más pesan:
1. La agenda en franjas con margen y el plazo de 12 h para confirmar (son las preguntas que no alcanzaste a enviar).
2. El orden de construcción: paquetes y cursos después del núcleo.
3. Un solo valor presencial, igual a domicilio que en el espacio del profesor.
4. Las reseñas: una por cuenta y profesor.
5. Renovar los certificados cada 12 meses.

## Pendiente con el contador (antes del primer pago real)
- Si las clases particulares que vende Profetopía están **afectas o exentas de IVA**. Esto cambia todo el desglose: si están exentas, no hay neto ni IVA que separar.
- Qué documento le emite Profetopía al apoderado (boleta afecta o exenta).
- La boleta de honorarios del profesor a Profetopía: la retención y quién la paga.
- Si conviene más el modelo de intermediario (el profesor le emite la boleta al apoderado y Profetopía solo factura su comisión).
