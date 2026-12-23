# Pendientes — Profetopía

> Decisiones abiertas. Cada una dice qué bloquea. Actualizado el 2026-12-20.

## Con el contador (antes del primer pago real, Fase 9; idealmente antes de la Fase 5)
- [ ] ¿Las clases particulares que vende Profetopía están **afectas o exentas de IVA**? Define `vat_bp` (1900 o 0).
- [ ] ¿Qué documento le emite Profetopía al apoderado (boleta afecta o exenta)?
- [ ] Boleta de honorarios del profesor a Profetopía: ¿quién paga la retención? ¿Por qué monto bruto se emite?
- [ ] ¿Conviene más el modelo de intermediario (el profesor le emite la boleta al apoderado)? Hoy está decidido que "Profetopía vende todo".
- [ ] ¿Quién absorbe la comisión de Mercado Pago?

## Con un abogado (antes de abrir)
- [ ] Datos de menores y datos NEE (sensibles) bajo la **Ley 21.719**: consentimiento del apoderado, cuánto tiempo se guardan, derechos de acceso y eliminación.
- [ ] Términos, Privacidad y Condiciones para profesores (con versión que el profesor acepta).
- [ ] Certificado de inhabilidades para trabajar con menores: ¿basta con que el profesor suba el certificado o el equipo debe consultar el registro? Bloquea la Fase 6.

## De negocio (Claude no lo decide)
- [ ] Dominio: ¿profetopia.cl está disponible? Bloquea la Fase 9.
- [ ] Fecha de apertura. Bloquea `platform_schedule`.
- [ ] Visto bueno del usuario al logo (propuesto el 2026-12-22, ya en pruebas) y tono final. Bloquea la Fase 3.
- [ ] Paquetes (Fase 10): vencimiento de créditos, devolución de un crédito por cancelación, reembolso de lo no usado.
- [ ] Cursos (Fase 11): mínimo de alumnos, qué pasa si no se llena, política de cancelación del curso.
- [ ] ¿Se pide evidencia de la experiencia NEE o basta con que el profesor la declare?

## Supuestos de la ficha por confirmar
- [ ] Agenda en franjas con margen de traslado (por defecto 30 min, solo a domicilio).
- [ ] Plazo para confirmar: 12 h desde el pago o hasta el inicio, lo que ocurra primero.
- [ ] Anticipación mínima de 24 h (configurable entre 2 y 72 h); horizonte de 3 meses.
- [ ] Duraciones de 60, 90 y 120 min.
- [ ] Un solo valor presencial, igual a domicilio que en el espacio del profesor.
- [ ] Enlace de videollamada que pega el profesor; dirección del espacio visible desde la confirmación.
- [ ] Reseña: una por cuenta y profesor, actualizable.
- [ ] Certificados con vigencia de 12 meses.
- [ ] Reagendar sin costo con más de 48 h, una vez por clase.
- [ ] Pago al profesor martes y viernes.
- [ ] Posicionamiento 65/35.

## Técnicos
- [ ] **Conector de Supabase de Claude:** está conectado a otra cuenta (la de eatopia/coolinary) y no ve `profetopia-pruebas`. Mientras tanto, las migraciones se aplican pegándolas en el editor SQL del panel. Para automatizarlo: conectar el conector a la cuenta jorgequezadaappstore, o instalar la CLI de Supabase con su login.
- [ ] Revisar la lista de materias (13) y si faltan niveles (ej. "pre-básica").


## Agregado el 2026-12-22
- **Producción:** volver a exigir confirmación de correo y configurar un SMTP propio (Resend) antes de abrir; en pruebas quedó apagada.
- **Ingreso con Google:** pendiente por decisión del usuario (2026-12-21); el código ya separa el ingreso en `app/actions/auth.ts`.
- **Auditoría antislop 001:** hallazgos 1 y 2 (chips) quedaron resueltos en `apps/web`; 3–5 siguen abiertos.
