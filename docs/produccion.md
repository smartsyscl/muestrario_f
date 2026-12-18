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

## Correos transaccionales

La migración 010 crea una cola y un disparador que registra los mensajes junto
con el cambio del pedido. Se notifican recepción, cotización confirmada, abono,
inicio de fabricación, listo, entrega y reprogramación. Los pedidos sin correo
no reciben mensajes. No se envían mensajes por pedidos históricos al migrar.

1. Crear una cuenta en Resend y verificar el dominio remitente mediante sus
   registros DNS. Configurar `RESEND_API_KEY` con permiso de envío y
   `EMAIL_FROM` con una dirección del dominio verificado.
2. Configurar `CRON_SECRET` con un secreto aleatorio de al menos 32 caracteres
   y aplicar la migración 010 con permisos de lectura y escritura para la
   aplicación. Mantener bases separadas por entorno.
3. Configurar `EMAIL_SEND_AFTER` con la fecha UTC de inicio en formato ISO para
   excluir mensajes anteriores a la activación. En Preview configurar
   `EMAIL_TEST_TO` con un buzón propio antes de activar
   `TRANSACTIONAL_EMAIL_ENABLED=true`. Los mensajes de Preview se redirigen a ese
   buzón. En Production habilitar únicamente tras comprobar la entrega.
4. La aplicación intenta enviar después de guardar cada cambio. La tarea diaria
   de Vercel recupera pendientes. Para reintentos más rápidos configurar un
   programador autorizado que invoque el endpoint con `Authorization: Bearer
   <CRON_SECRET>`. Revisar los límites del plan de Vercel.
5. Revisar `transactional_emails` donde `needs_review=true` y los registros de
   entrega de Resend. Si hubo un timeout, comprobar en Resend antes de reenviar.
   Las claves de idempotencia del proveedor duran 24 horas. Definir retención
   de destinatarios y acceso a la cola según las necesidades del taller.

### Diseño de los correos

### Pago del saldo

El enlace requiere un código enviado al correo del pedido antes de mostrar
datos o abrir Mercado Pago. Aplicar 016 después de 015 y del despliegue
compatible. No se necesita una variable nueva. En Preview el correo del pedido
debe coincidir con EMAIL_TEST_TO para recibir el código. El código dura diez
minutos y la sesión dura veinte. Los enlaces existentes también requieren
verificación tras el despliegue.

Aplicar 015 después de 014 en cada base, tras desplegar el código compatible.
El correo de pedido listo incluye un enlace privado al sitio del taller. Allí
el cliente confirma el importe y continúa a Checkout Pro. La confirmación del
servidor registra el saldo y habilita la entrega. Un pedido listo anterior
puede recibir el enlace desde el panel.

No registrar un saldo manual si existe un intento en línea activo. Consultar
Mercado Pago desde el detalle del pedido para recuperar notificaciones perdidas.
Los estados en revisión requieren conciliación con el proveedor. Mantener
separadas las credenciales y bases de pruebas y producción. La opción de pago
total inicial permanece deshabilitada.

V5 adapta el contenido al evento. La cotización incluye el total y el primer
abono. Al quedar listo, se solicita el saldo pendiente si es mayor que cero.
El taller coordina el medio de pago y registra la recepción en el panel.
Ese registro genera una confirmación. Mercado Pago solo procesa el primer
abono en el flujo actual. Archivo se carga desde el dominio del taller en
clientes compatibles y usa Arial como alternativa.

Tras desplegar el código compatible, aplicar 014 en Neon después de 013.
Los mensajes anteriores conservan su versión para los reintentos. Revisar
las vistas previas y probar un pedido completo en Preview.

La versión 4 usa la fotografía del taller en JPEG. Tras desplegar el código
compatible, aplicar 013 después de 012. Solo los mensajes nuevos usan V4.
Algunos clientes de correo bloquean las imágenes remotas hasta que el
destinatario autoriza su descarga.

El diseño V3 incluye el monograma y una ilustración alojados como PNG públicos,
una línea de estado y el resumen del pedido. La ilustración es decorativa.
Los clientes que bloquean imágenes seguirán mostrando el nombre del taller
y los datos del pedido. La vista previa permite elegir el tipo de correo.

Tras desplegar el código compatible, aplicar 012 en Neon después de 011.
La migración cambia la versión predeterminada para mensajes nuevos y conserva
las versiones anteriores para los reintentos. En Preview verificar la entrega
al buzón de prueba y que las imágenes públicas carguen desde el dominio dev.

La vista previa está disponible en el panel, en Correos del taller. Para usar
el diseño HTML en mensajes nuevos, aplicar la migración 011 después de la 010
en la base de cada entorno. Los mensajes existentes conservan su formato
original para mantener la idempotencia de los reintentos.

## Consultas y recuperación

Revisar alertas en el panel y el registro de Mercado Pago. Conservar pedidos,
checkout y pagos para conciliación. Registrar motivos y ajustes siguiendo el
procedimiento del taller. Ante un incidente, detener nuevos cobros, revisar
webhooks y respaldos y restaurar primero en una base aislada.
