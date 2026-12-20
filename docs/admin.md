> Base: receta Eatopía, adaptada a Profetopía el 2026-12-20. Lo específico de Profetopía está en la última sección y manda sobre lo genérico.

# Panel del equipo (`/admin`)

Vive dentro de la misma app. Protegido por rol en el middleware **y** por RLS.

## Permisos
- `is_admin()` = "es del equipo". Lo que cada uno puede hacer es `admin_can('permiso')`, con una lista cerrada de permisos (igual en TypeScript y en un `CHECK`, comparada en la prueba de paridad). Ejemplos: `verification`, `services_manage`, `refunds`, `payouts`, `users_manage`, `provider_edit`, `reviews`, `support`, `promotions`.
- **Toda función de admin nueva usa `admin_can('…')`, no `is_admin()`**, registra en `admin_actions` y se agrega a la lista de actividad.
- Las tablas sensibles (cuentas bancarias, pagos, documentos, facturación, soporte) exigen el permiso en su política. Las operativas (perfiles, reservas, proveedores, servicios, reseñas) las lee todo el equipo.
- **Superadmin:** un correo fijo (variable de entorno + función SQL) que queda como tal la primera vez que entra con su correo confirmado. Tiene todos los permisos, es el único que arma el equipo y nadie lo puede quitar. Una cuenta de proveedor no puede ser del equipo.
- `admin_actions` solo crece: nadie la edita ni la borra; la lee solo el superadmin.

## Lo que el equipo no puede hacer
**El precio es del proveedor.** Ser del equipo no basta para cambiar un precio, una tarifa o la comisión: triggers lo rechazan salvo el propio proveedor o la plataforma. El equipo **propone** un precio y el proveedor lo acepta desde su panel. Así nadie puede decir que la plataforma le cambió el precio.

## Pantallas (orden sugerido de construcción)
1. **Hoy:** lo que necesita acción ahora (reservas sin confirmar con plazo vencido, saldos impagos, verificaciones esperando, reembolsos pendientes, soporte sin responder).
2. **Servicios:** lista y **ficha del servicio** (`/admin/servicios/[código]`): estado, dinero congelado, historial, y acciones: confirmar llegada, cerrar, cancelar eligiendo penalización, abrir/resolver disputa.
3. **Usuarios y proveedores:** ficha del proveedor con reputación, categoría, faltas, documentos, historial del equipo; suspender, levantar recargo, perdonar falta, pedir otro documento, editar perfil/horario/cobertura, pausar reservas.
4. **Solicitudes:** verificación de proveedores, cambios de enlace, cuentas bancarias, reseñas reportadas.
5. **Dinero:** por reembolsar, documentos tributarios por revisar, lote de pagos del día, pagos sobrantes, promociones y fechas especiales.
6. **Soporte:** chat con límite de mensajes.
7. **Métricas:** reservas, ingresos, conversión de búsqueda a pago, sin datos personales.
8. **Equipo y permisos** (solo superadmin) y **Actividad**.

## Moderación
- Reseñas: retirar y restituir con motivo (`admin_can('reviews')`).
- Eliminar una cuenta: se anonimiza; si hay plata por pagarle al proveedor o reservas vivas, se resuelve antes.

## Profetopía
- **Verificación de profesores:** cédula por ambos lados, foto, nombre real, **título** (pedagogía o afín) y **qué materias aprueba ese título**, **certificado de inhabilidades para trabajar con menores**, **certificado de antecedentes**. Cada uno se aprueba o rechaza con motivo de una lista cerrada. *(2026-12-20, ficha aprobada)*
- Un profesor puede pedir agregar una materia nueva; el equipo la aprueba contra su título.
- Los certificados vencen a los 12 meses *(supuesto)*: el profesor sale del catálogo sin perder clases ya pagadas, y la pantalla **Hoy** muestra los que vencen esta semana.
- Cómo se valida el certificado de inhabilidades (documento subido vs. consulta del equipo en el registro) queda en `pendientes.md`.
