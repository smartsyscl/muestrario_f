# Preparación de producción

La rama `evolution` mantiene los pagos de prueba. La integración real queda
deshabilitada por defecto. La activación requiere autorización del dueño y
configuración privada en Vercel. No guardar credenciales en Git ni enviarlas por chat.

## Antes de publicar

1. Crear una base Neon exclusiva de producción y un rol de aplicación con los
   permisos mínimos sobre las tablas y secuencias necesarias. Usar TLS con
   verificación de certificado. Confirmar copias y probar la recuperación.
2. Revisar el esquema y aplicar las migraciones pendientes de `db/migrations` en
   orden con un rol de migración. La 009 agrega límites de solicitudes y alertas
   de pagos. Varias migraciones anteriores no son repetibles. Aplicar primero
   en una base aislada. No ejecutar sobre una base con pedidos sin revisar el esquema.
3. Configurar en Vercel Production `DATABASE_URL`, `ORDER_ADMIN_PASSWORD` y
   `ORDER_ADMIN_SESSION_SECRET`. Usar una contraseña fuerte y un secreto
   aleatorio independiente de al menos 32 caracteres.
4. Configurar `MP_ACCESS_TOKEN`, `MP_COLLECTOR_ID`, `MP_WEBHOOK_SECRET` y
   `MP_BASE_URL=https://www.fdefrancisca.cl` para la aplicación productiva.
   Configurar el webhook HTTPS en Mercado Pago para eventos Order y los eventos
   de pagos aplicables. URL `https://www.fdefrancisca.cl/api/mercadopago/webhook`.
5. Mantener `MP_PRODUCTION_ENABLED=false` hasta terminar la revisión. Para
   activar con autorización, establecer `MP_PRODUCTION_ENABLED=true` y
   `MP_SANDBOX=false` solo en Production. Preview usa sus propias credenciales
   y `MP_SANDBOX=true`.
6. El despacho online se ofrece en producción únicamente con
   `SHIPPING_RATE_CONFIRMED=true`. Este indicador confirma expresamente la
   tarifa plana de $6.000 CLP definida en `app/delivery.ts`. Si las tarifas
   definitivas varían por comuna, implementar el tarifario antes de habilitarlo.
   Sin confirmación se ofrece retiro en el taller.
7. Revisar HTTPS, dominio, protección de Vercel y permisos de Neon. El límite
   de solicitudes en producción usa la IP enviada por Vercel y la tabla 009.
   Configurar además límites perimetrales. Eliminar periódicamente registros
   antiguos de `request_limits` mediante una tarea autorizada.
8. Verificar catálogo, personalización, pedido, panel y agenda en iPhone y PC.
   Validar aprobación, rechazo, revisión, reintentos, duplicados y webhook en
   sandbox. Los estados pendientes reales y contracargos requieren validación
   con el proveedor. El saldo se registra manualmente en el panel.
9. Revisar cancelaciones, devoluciones y contracargos en Mercado Pago. Las
   alertas de movimientos adversos recibidos se muestran para revisión manual.
   Marcar revisado no modifica importes ni devuelve dinero. Conciliar también
   los movimientos que no lleguen por webhook y los pagos asociados por ID individual.
10. Tras autorización expresa, desplegar y realizar una operación real
    controlada. Confirmar vendedor, CLP, importe, abono único, historial y
    saldo. Si falla, desactivar `MP_PRODUCTION_ENABLED`, redesplegar y conciliar
    cualquier operación abierta antes de reintentar.

## Consultas y recuperación

Revisar alertas en el panel y el registro de Mercado Pago. Conservar pedidos,
checkout y pagos para conciliación. Registrar motivos y ajustes siguiendo el
procedimiento del taller. Ante un incidente, detener nuevos cobros, revisar
webhooks y respaldos y restaurar primero en una base aislada.
