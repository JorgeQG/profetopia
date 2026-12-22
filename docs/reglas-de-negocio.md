# Reglas de negocio — Profetopía

> Fuente: ficha del nicho aprobada el 2026-12-20 (`ficha-del-nicho.md`). Cada regla lleva fecha y motivo. Lo marcado *(supuesto)* lo propuso Claude y está por revisar.

## Profesores
- **Siempre titulados:** pedagogía o un título profesional afín a la materia. El equipo aprueba qué materias habilita cada título. *(2026-12-20: confianza de los apoderados, diferenciación frente a los avisos informales)*
- Son personas naturales, nunca empresas. *(2026-12-20: simplifica la verificación y lo tributario)*
- **Verificación:** cédula por ambos lados, foto, nombre real, título, **certificado de inhabilidades para trabajar con menores** y **certificado de antecedentes**. *(2026-12-20: muchos alumnos son menores)*
- Los certificados se renuevan cada 12 meses; si uno vence, el profesor sale del catálogo y conserva las clases ya pagadas. *(supuesto)*
- La experiencia en NEE la declara el profesor y es un filtro de búsqueda. *(2026-12-20, ficha)* Si se le pide evidencia: *pendiente*.

## Clientes
- Una cuenta (apoderado o alumno adulto) paga y tiene uno o más perfiles de alumno. Una clase lleva de 1 a 5 alumnos (tope subido de 4 a 5 el 2026-12-21, pedido del usuario), y la cuenta que paga los nombra a todos (pueden ser de otra familia, como amigos que van juntos). *(2026-12-20, ficha)*
- Sin empresas ni colegios, y sin facturas a empresa. *(2026-12-20)*

## Búsqueda y agenda
- Se filtra por materia, nivel, modalidad, comuna (si es presencial), fecha y hora, duración, alumnos y NEE. *(2026-12-20)*
- Franjas sin superposición; el margen de traslado (`travel_buffer_min`) se aparta antes y después de cada clase a domicilio. *(supuesto: la respuesta no alcanzó a enviarse)*
- Anticipación mínima: 24 h por defecto, configurable entre 2 y 72 h. Horizonte: 3 meses. *(supuesto)*

## Confirmación del profesor
- El pago confirma la clase. Plazo para acusar recibo: `ack_deadline = least(paid_at + 12 h, starts_at)`. *(supuesto: respuesta no enviada; 12 h porque las clases se reservan con poca anticipación)*
- Si no responde, la clase **no se cancela sola**: se marca, se avisa al equipo y se le penaliza según su reputación. Si rechaza, se devuelve el 100% al cliente y se le penaliza. Antes de rechazar, el profesor ve qué penalización va a recibir. *(2026-12-20, regla de Eatopía)*
- El profesor no cancela solo una clase confirmada: escribe a soporte. *(regla de Eatopía)*

## Estados
Los mismos de Eatopía (ver `CLAUDE.md` §6). La clase pasa a `in_progress` cuando el profesor marca que empezó o, si nadie la marca, sola al llegar la hora de inicio *(supuesto)*, y se cierra sola al terminar su duración (pg_cron cada 15 min).

## Cancelación y reagendamiento
| Momento | Qué pasa |
|---|---|
| Cliente, más de 48 h antes | 100% devuelto, o reagendar sin costo (una vez por clase) *(el límite de una vez es supuesto)* |
| Cliente, 48 h o menos | Sin devolución. La reserva pasa a `cancelled` con `late_cancellation = true`, y el profesor recibe su `provider_payout_clp` como si hubiera hecho la clase |
| Cancela o no llega el profesor | 100% al cliente + penalización que elige el equipo |

- `refundRate(hoursBefore)`: 1 si `> 48`, 0 si no. Es una función pura con espejo SQL y prueba de paridad. *(2026-12-20, ficha: 48 h)*
- Reagendar: el cliente elige otro horario disponible del mismo profesor, y la función mueve `blocked_range` bajo el mismo `EXCLUDE`. El precio no cambia aunque el profesor lo haya subido. *(supuesto)*
- Una clase reservada con 48 h o menos de anticipación nace sin reembolso, y el checkout lo avisa. *(2026-12-20)*

## Comisión y posicionamiento
- La comisión es una puja: el profesor la elige entre 15% y 30% del neto (enteros), y parte en 20%. *(2026-12-20, ficha)*
- Programa de lanzamiento: 7% en las primeras 3 clases pagadas, durante los primeros 3 meses del profesor. Reemplaza la tasa, no se suma. Nadie reserva antes de la apertura. *(2026-12-20, ficha)*
- **Notas (calificaciones): escala chilena de 1,0 a 7,0, con un decimal y coma** (decidido por el usuario el 2026-12-22: así se leen las notas en Chile). Se muestran como nota de prueba corregida: lápiz azul de 4,0 a 7,0, rojo de 1,0 a 3,9, dentro de un círculo a mano (10 trazos distintos, `components/grade-mark.tsx`). Redondeo a un decimal, mitad hacia arriba (`formatRating`).
- Orden de búsqueda: 65% calificación (normalizada 4,0–7,0; sin reseñas = 5,5) + 35% puja, nunca sobre la tasa efectiva. Es la regla anterior (3,0–5,0; 4,0 sobre 5) llevada a la escala 1–7 con la misma proporción, así que el orden no cambió (migración `20261224120000_notas`). *(supuesto: valor de Eatopía)*
- Categorías Bronce–Platino: no están en el núcleo. *(2026-12-20, "después, si el negocio lo pide")*

## Reseñas
- Una por cuenta y profesor. La escribe quien pagó una clase completada y la puede actualizar hasta 30 días después de su última clase completada con ese profesor. El profesor no la responde ni la edita, pero puede reportarla. *(supuesto: las clases se repiten y una reseña por clase sería ruido)*
- Se publica con el nombre e inicial de la cuenta, nunca con el nombre del alumno. *(2026-12-20: privacidad de menores)*

## Unidades de venta que vienen después
- **Paquete (Fase 10):** N créditos prepagados. Falta decidir el vencimiento, si un crédito se devuelve al cancelar con más de 48 h y el reembolso parcial de lo no usado. *Pendiente.*
- **Curso con cupos (Fase 11):** sesiones fijas que bloquean la agenda del profesor. Falta decidir el mínimo de alumnos para dictarlo y qué pasa si no se llena. *Pendiente.*
