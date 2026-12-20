# Pagos — Profetopía

> Basado en la receta de Eatopía, adaptado el 2026-12-20. Todo lo de aquí lleva pruebas obligatorias.

## Decisiones
- **Profetopía vende la clase completa** al apoderado y le paga al profesor contra su boleta de honorarios. *(2026-12-20, ficha: así se controla el cobro y el reembolso)*
- **Se cobra el 100% al reservar.** No hay abono ni saldo. *(2026-12-20: montos chicos, cancelación a 48 h)*
- **Mercado Pago Checkout Pro**, por REST, sin SDK, con las respuestas validadas con Zod. `binary_mode: true` y sin efectivo. *(2026-12-20)*
- **Pago al profesor** por transferencia los martes y viernes, solo de clases `completed` o con cancelación tardía, con cuenta bancaria y boleta aprobadas. *(supuesto: valor de Eatopía)*
- Quién absorbe la comisión de Mercado Pago: **pendiente** (por defecto la plataforma, dentro de su comisión).

## Desglose
```
subtotal_clp        = tramo × alumnos × duración (ver modelo-de-datos.md)
total_clp           = subtotal_clp                      (lo que ve y paga el cliente)
net_total_clp       = total ÷ (1 + vat_bp/10000)        ← redondeo entero mitad arriba
sale_vat_clp        = total − neto
commission_clp      = tasa × neto
provider_payout_clp = neto − comisión
```
- `vat_bp` = 1900 (19%) **mientras no lo confirme el contador.** Si las clases resultan exentas, `vat_bp` = 0 y el neto es igual al total; el código no cambia, solo la constante y su espejo SQL. El `vat_bp` y el `vat_model` se congelan en cada reserva.
- Ningún monto viene del cliente: `prepare_booking()` recalcula todo.

## Cancelación tardía (48 h o menos)
- No hay reembolso. `provider_payout_clp` y `commission_clp` quedan como estaban; la reserva entra en el lote de pago del profesor igual que una completada. *(2026-12-20, ficha)*

## Reembolsos
- 100% cuando: el cliente cancela con más de 48 h, el profesor rechaza o cancela, o hay un pago sobrante.
- Los ejecuta el equipo desde Pagos → Por reembolsar, o se marca "Ya lo devolví". `record_booking_refund()` solo con service role.

## Pagos sobrantes
Un pago que no confirma nada va a `stray_payments` y se reembolsa completo y solo, con clave de idempotencia. *(regla de Eatopía)*

## Retención de la boleta de honorarios
Quién paga la retención y cómo se calcula el monto bruto de la boleta: **pendiente con el contador.** Mientras tanto, `provider_payout_clp` es lo que el profesor recibe por la clase, y la forma de la boleta se define antes de la Fase 5.
