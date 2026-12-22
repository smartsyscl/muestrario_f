# F de Francisca · Guía de continuidad para Codex, Claude y otras IA

## Empieza aquí

Tienda chilena de lámparas personalizadas y panel privado de un taller. El cliente elige modelo, franjas y tonos, define entrega y paga un abono en Mercado Pago. Una sola administradora gestiona los pedidos, principalmente desde iPhone. El objetivo inmediato es validar el flujo completo del taller en desarrollo antes de habilitar cobros reales.

- Repositorio [smartsyscl/muestrario_f](https://github.com/smartsyscl/muestrario_f). Base de trabajo y destino de PR: `evolution`. **Mantén `master` y producción fuera de los cambios hasta autorización expresa.**
- Versión verificada en GitHub: [734fe60](https://github.com/smartsyscl/muestrario_f/commit/734fe6052ddd9bfabf89fd8edb248ec19720ba50). Vercel informó despliegue exitoso. Falta comprobar visualmente el último cambio de estados en el entorno remoto.
- [Tienda de pruebas](https://dev.fdefrancisca.cl/) · [Panel](https://dev.fdefrancisca.cl/gestion/pedidos) · Producción reservada: `www.fdefrancisca.cl`.
- Responde en español, con instrucciones concretas y un paso verificable cada vez. El dueño hace las pruebas en navegador y suele enviar capturas. Indica rama, resultado probado, limitaciones y próximo paso. Oculta datos de clientes, tokens y contraseñas.
- Para ahorrar contexto, lee primero esta guía y las instrucciones locales aplicables. Compara el commit actual, revisa solo el módulo de la tarea y sus pruebas. El código vigente prevalece si esta guía quedó atrás. La nueva cuenta necesita sus propios permisos en GitHub, Vercel, Neon y Mercado Pago.

### Primer mensaje sugerido para otra IA

> Retoma F de Francisca usando CONTEXTO_IA.md. Verifica la rama remota evolution y los cambios desde 734fe60. Continúa con la prueba de taller FF-18 descrita abajo. Si ya avanzó, identifica el siguiente paso pendiente. Trabaja en español y limita las lecturas al módulo afectado. Distingue simulaciones locales, sandbox y producción. No publiques en master, no cobres dinero real y no borres datos. Antes de cambiar un flujo, explica el impacto en pedidos existentes.

## Hito reciente · interfaz y acceso al taller

En `evolution` se incorporaron transiciones discretas del catálogo, estados de carga y respeto por movimiento reducido. Se usa la fuente local existente para evitar la petición externa de tipografía. El acceso administrativo requiere contraseña y código por correo mediante Resend. El código vence en 10 minutos, admite cinco intentos y las sesiones anteriores quedan invalidadas.

Para activar en Preview, aplicar una vez `db/migrations/019_admin_email_challenges.sql` en la base de Preview y configurar `ADMIN_LOGIN_EMAIL` con el correo autorizado. Se requieren también `RESEND_API_KEY`, `EMAIL_FROM`, `ORDER_ADMIN_PASSWORD` y `ORDER_ADMIN_SESSION_SECRET`. Redesplegar Preview y verificar el acceso desde iPhone. Sin configuración, el acceso queda cerrado. No se modificaron pagos ni producción.

Pasaron la compilación, el chequeo de tipos, 24 pruebas existentes y una prueba local del código con envío simulado. Queda pendiente verificar visualmente en dispositivo y comprobar el envío real en Preview.

### Diagnóstico de acceso al taller

El usuario es `gestion`. Se mejoraron los mensajes para distinguir espera de código, límite temporal y fallos al preparar o enviar el código después de validar credenciales. Los registros del servidor identifican fallos de base o correo sin guardar secretos. Pasaron los tipos y 24 pruebas. Pendiente verificar el acceso real en Preview y que las migraciones 009 y 019 estén aplicadas.

### Login compacto y diagnóstico

Se redujo el ancho y la altura del acceso, ocultando la ilustración en móvil. Los fallos posteriores a la contraseña distinguen preparación en Neon y envío por Resend. Pasaron tipos y 24 pruebas. Pendiente verificar en Preview la migración 019 y la entrega real del código.

### Transición de acceso y skeleton del taller

Al verificar el código se muestra una transición con skeleton del panel mientras responde el servidor. La agenda tiene skeleton de carga y entrada suave; la selección de tonos muestra una confirmación animada. Se respeta movimiento reducido. Tipos, 24 pruebas y compilación webpack aprobados. El navegador automatizado local no pudo iniciar Chrome; falta comprobar visualmente la transición en Preview, especialmente en iPhone.

### Cuenta y edición de clientes

El menú de tres puntos del pedido reúne nombre, correo, celular, Instagram y dirección de despacho. Los cambios verifican la revisión del pedido y conservan los importes. Los avisos se administran desde Mi cuenta, junto con la foto y la recuperación de contraseña por código.

Aplicar una vez `db/migrations/020_admin_account.sql` en Neon Preview antes de usar el nuevo despliegue. La contraseña inicial sigue en `ORDER_ADMIN_PASSWORD`; después de restablecerla, la cuenta usa el hash scrypt de Neon. El cambio invalida sesiones y códigos pendientes. La foto se convierte a WebP en el servidor.

Tipos, 26 pruebas y compilación webpack aprobados. Se probó la recuperación y revocación con PostgreSQL local y correo simulado. Pendiente verificar visualmente en móvil y el envío real en Preview.

### Coherencia visual de Mi cuenta

Mi cuenta comparte la estructura y colores del dashboard. Se mantienen las transiciones, el movimiento reducido y la entrada animada de recuperación y del menú del cliente. Falta validar visualmente en móvil.

### Comunicación compacta

El módulo de mensajes tiene apertura animada, destinatario destacado y respeta movimiento reducido. Tipos y 26 pruebas aprobados. Pendiente revisión visual en Preview.

## Punto exacto de reanudación

### Seguridad del retorno de pago

La ruta `/pago` descarta parámetros ajenos al retorno mínimo, evita caché y
referencias externas y limita consultas en Vercel. El UUID de checkout aún
permite consultar un resumen si se conoce el enlace. Evaluar verificación de
identidad antes de mostrar detalles sensibles. Validar el retorno real de MP
en sandbox después del cambio.

### Comunicación con clientes y avisos del taller

Preview admite `EMAIL_DELIVERY_MODE=allowlist` y `EMAIL_ALLOWED_TO` con
direcciones separadas por comas. Solo esas direcciones reciben envíos reales;
el resto se redirige a `EMAIL_TEST_TO`. Una lista inválida detiene los envíos.
Revisar la cola antes de cambiar el modo. No usar `customer` para esta prueba.

El procesamiento posterior a cada evento atiende hasta diez mensajes de la cola.
El panel muestra pendientes disponibles de inmediato y permite procesarlos.
En Preview los destinatarios siguen sujetos a EMAIL_TEST_TO salvo activación explícita.

La migración 018 amplía el aviso de pedido web con una instantánea de fecha
chilena, contacto, producto, tonos, entrega y monto registrado al crear el
pedido. Si todavía no hay pago, se indica expresamente. El botón abre el panel
privado. Aplicar 018 en Neon Preview después de 017 antes de probar pedidos nuevos.

Se ajustó la casilla de avisos para evitar que los estilos de campos de texto
la expandan. El formulario queda limitado a 32 rem y la etiqueta conserva un
área táctil de 44 px.

La sección de vista previa se retiró del panel. El diagnóstico aparece cuando
hay demoras o revisión. Cada pedido permite corregir el correo y escribir un
mensaje manual autenticado. La corrección revoca sesiones y códigos de saldo;
los mensajes sin intentar cambian de destinatario y los intentados quedan en
revisión. Los ya enviados no se reenvían automáticamente.

La migración 017 agrega avisos opcionales para pedidos web y configuración del
destinatario en el panel. Los pedidos manuales no generan este aviso. El buzón
debe existir o tener reenvío configurado con el proveedor de correo del dominio.

Producción usa el destinatario real. Preview redirige a EMAIL_TEST_TO salvo
que se configure explícitamente EMAIL_DELIVERY_MODE=customer. Antes de activar
ese modo, revisar la cola y fijar EMAIL_SEND_AFTER a la hora UTC de inicio para
evitar envíos históricos. El modo también habilita códigos de saldo al cliente.
Aplicar 017 en Neon Preview antes de probar. Verificar con un pedido web nuevo,
un correo manual y una corrección de destinatario. No cambiar master.

### Verificación de acceso al saldo

El enlace de saldo ahora requiere un código de ocho dígitos enviado al correo
registrado. Antes de verificar no muestra folio ni importe. El código vence
en diez minutos, admite cinco intentos y se usa una sola vez. La sesión
HttpOnly dura veinte minutos y queda vinculada al enlace. El servidor vuelve
a validar la sesión antes de iniciar Mercado Pago.

Aplicar 016 en Neon Preview después de 015. En Preview el correo del pedido
debe coincidir con EMAIL_TEST_TO. Se reutiliza ORDER_ADMIN_SESSION_SECRET con
separación de dominio para proteger el código. El cron elimina credenciales
vencidas. Se verificó el acceso con envío simulado y PostgreSQL en memoria.
Falta probar recepción real del código y el retorno de Mercado Pago en Preview.

### Cobro del saldo con Mercado Pago

El primer abono mantiene su flujo actual. Al marcar listo, se crea un enlace
con token aleatorio para el saldo y el correo V6 incluye el botón de pago.
Cada intento de saldo tiene su propia order e identificador de idempotencia.
La conciliación verifica vendedor, moneda, importe y estado antes de registrar
el pago. La entrega queda bloqueada mientras exista deuda o revisión.

Para pedidos que ya estaban listos, usar «Enviar enlace de saldo» en el panel.
Los ajustes invalidan enlaces anteriores cuando no hay intentos activos.
El registro manual sigue disponible antes de iniciar un intento en línea.
La modalidad de pago total queda prevista en el modelo y aún no se ofrece.

Tras desplegar el código, aplicar 015 en Neon Preview después de 014.
Verificadas migraciones 001–015 en PostgreSQL en memoria, pruebas locales y
compilación. Falta validar el segundo pago real de prueba en sandbox,
webhook, rechazo y retorno. No se realizaron cobros ni migraciones en Neon.

### Correos por etapa y saldo final

V5 usa Archivo, con alternativa Arial cuando el cliente no admite fuentes
remotas. Solicitud no muestra importes, cotización muestra total y primer
abono, confirmación muestra abono y saldo, fabricación y reprogramación
informan fechas, y listo solicita el saldo pendiente. Registrar el saldo en
el panel genera una confirmación. La entrega no afirma que se pagó si hay deuda.

Mercado Pago procesa el primer abono. El saldo final se coordina con el taller
y se registra manualmente. La migración 014 activa V5 y amplía el evento de
saldo. Aplicarla en Preview después de 013 y del despliegue compatible.
Se verificaron 15 pruebas locales y las migraciones 001 a 014 con un flujo
de siete eventos en PostgreSQL en memoria. Falta probar el correo real en
Preview. No se aplicaron migraciones en Neon desde este entorno.

### Fotografía en correos

Se incorporó la fotografía del propietario a la cabecera de los correos V4.
Se usa un recorte JPEG público de 960 × 480 para compatibilidad con clientes
de correo. La vista previa del panel usa V4. Tras desplegar, aplicar 013 en
Neon Preview si 012 ya está aplicada. Los mensajes anteriores conservan su
versión para mantener los reintentos idempotentes. Probar con un pedido nuevo.

### Fotografía de la pantalla de pago

Se reemplazó la ilustración del retorno de pago por la fotografía entregada
por el propietario. Se optimizó a WebP de 960 × 750 para escritorio y móvil.
El recorte se adapta al espacio disponible. La imagen es decorativa y no
representa necesariamente el pedido del cliente. No se cambió el correo ni
la lógica de pagos.

### Pantallas de confirmación para clientes

Se renovó el retorno de Mercado Pago con identidad del taller, ilustración
decorativa, estado visible, folio, importe y próximos pasos. Se contemplan
confirmación, rechazo, revisión y verificación pendiente. El reintento conserva
la validación del servidor. La confirmación de solicitud muestra los tonos
elegidos y permite copiar el folio.

TypeScript y compilación con webpack correctos. El flujo completo y la apariencia
en iPhone quedan pendientes de revisión en Preview. No se requieren migraciones
para este ajuste visual ni se realizaron cobros reales.

### Diseño visual de correos

El propietario confirmó que la entrega por Resend funciona. Se incorporó el
diseño V3 con monograma, ilustración de lámpara, estado y resumen adaptable.
El panel permite previsualizar los siete tipos de correo. La ilustración es
decorativa y no representa la configuración exacta del pedido.

Después de desplegar en Preview, verificar que 011 esté aplicada en Neon y
ejecutar 012 una sola vez. Los mensajes existentes conservan su versión.
Revisar un correo nuevo en el buzón de prueba, especialmente en iPhone.
No se modificó producción.

### Correos transaccionales

Se añadió una plantilla HTML adaptable con identidad del taller y resumen del
pedido, además de vista previa en el panel. La migración 011 activa el formato
para mensajes nuevos y conserva el formato anterior en mensajes existentes.
Pendiente aplicar 011 en Preview y revisar la entrega visual.

La prueba de FF-24 creó dos mensajes con un intento y sin confirmación de envío.
Resend no mostraba correos enviados. Se añadió diagnóstico sin secretos y
reintento autenticado desde el panel. Pendiente identificar la respuesta de Resend.

Se preparó una cola en PostgreSQL con eventos del pedido, envío por Resend,
reintentos y revisión manual de envíos inciertos. La migración 010 y las
variables privadas se configuran por entorno. Ver `docs/produccion.md`.
Pendiente verificar dominio remitente, buzón de prueba y entrega real.

### Preparación de producción

Se preparó una activación explícita de Mercado Pago para Production, con
validación de entorno, vendedor y destino. Se agregaron límites de solicitudes
en producción y alertas para revisar movimientos adversos recibidos. El despacho
requiere confirmar la tarifa plana. Ver `docs/produccion.md` y migración 009.
Pendiente aplicar migraciones en una base aislada, configurar servicios privados,
validar conciliación y confirmar la operación controlada con autorización.
TypeScript, compilación con webpack y 10 pruebas locales finalizaron correctamente.
No se aplicó la migración 009 ni se habilitaron cobros reales desde este entorno.

Las filas del resumen muestran folio, modelo e indicador de estado compacto.
Pendiente revisar su presentación en escritorio y móvil.

El resumen de escritorio usa dos columnas de altura natural y una franja compacta
para cotizaciones. Se redujo el texto repetido en alertas de fabricación.
Pendiente revisar visualmente el ajuste en escritorio.

### Hito de interfaz del taller

Se añadió navegación a Analíticas, navegación inferior para pantallas pequeñas,
un resumen de producción y saldo activo, y reportes semanales y mensuales de
cotizaciones, abonos, modelos y tonos. El login identifica el acceso al taller.
Se conservan las acciones y reglas de pedidos existentes. Pendiente revisar
visualmente en iPhone y escritorio el despliegue de `evolution`. La consulta de
saldo muestra pedidos activos y los abonos del reporte corresponden al período.
La comprobación de TypeScript terminó correctamente. La compilación local con
Turbopack encontró una restricción de permisos de Windows; se comprobó también
con webpack. No se verificaron datos reales ni el despliegue desde este entorno.

El último cambio agregó filtros y estados de pago al resumen, listado y detalle, y bloqueó la reapertura del checkout durante una revisión. El usuario había cerrado un checkout sin pagar y veía «Esperando acreditación». Una orden abierta por sí sola no permite asegurar que hubo abandono.

1. **Revisión visual de FF-18:** el dueño revisó los estados en desarrollo e informó que se ven bien y todo funciona. No detalló importes ni fechas verificados. Antes de iniciar fabricación, confirmar que siga pagado y «Por iniciar», con abono de **$87.495 CLP**, una sola acreditación, saldo y fecha de entrega correctos. Si el pedido ya cambió, evitar repetir acciones.
2. Con un pedido de prueba pagado y «Por iniciar», pulsar «Iniciar fabricación» una vez. Verificar fecha de inicio en Chile, historial, agenda y que el compromiso de entrega se conserve.
3. Probar cambio de colores sin costo dentro de plazo, bloqueo fuera de plazo, ajuste de precio con motivo y reprogramación excepcional. Si FF-18 ya venció, usar otro pedido de prueba para validar el plazo vigente. Verificar saldo y fechas tras cada cambio.
4. Probar «Listo para entregar», registro del saldo de prueba y entrega. Revisar historial y que el pedido salga de pendientes. El registro administrativo del saldo es manual. El cobro online del saldo está pendiente de desarrollo.
5. Revisar el pedido abandonado y FF-19. Esperar respectivamente «Pendiente de pago» y «Pago rechazado», ambos sin abono, entrega ni fabricación si no hubo intentos posteriores exitosos. Validar en iPhone y escritorio.

**Siguiente trabajo tras estas pruebas:** conseguir una operación realmente pendiente en sandbox, completar la presentación visual del recibo con lámpara, tonos, importes y fechas, diseñar el cobro del saldo separado del abono, definir despachos definitivos, auditar seguridad y preparar producción. Confirmar prioridades con el dueño. La existencia de esta hoja de ruta no autoriza despliegues productivos.

## Reglas de negocio

- Pesos chilenos enteros, formato `es-CL`. Zona horaria `America/Santiago`. Folio visible `FF-<order_number>`; el detalle administrativo recibe el UUID interno en `?folio=`.
- Modelos con precio conocido pasan a pedido. Para medidas especiales se confirma el importe en el taller. Orden del catálogo: Atom y Mini, Mignon, Petit, Moyen y Grand, modelos de pie y pantallas. Conservar el orden de las franjas.
- Pedidos nuevos con `deposit_on_item=true`: abono = mitad de la lámpara redondeada hacia arriba. Despacho completo al saldo. Saldo = lámpara + despacho + ajustes − abono − saldo ya recibido. Ejemplo: $44.990 + $6.000 − $22.495 = $28.495. Respetar el cálculo histórico de los pedidos anteriores.
- Retiro gratis. Despacho de prueba $6.000 a Chile con región, comuna y dirección. Pendiente tarifario real por comuna en RM y regiones. Regiones en caja, Santiago normalmente kraft. Blue Express aún sin integrar.
- El abono acreditado deja el pedido en **Por iniciar**. La administradora decide cuándo comenzar cada fabricación. Entrega a 14 días corridos desde el abono. Cambios de colores sin cargo hasta 7 días antes de la entrega inclusive. Reprogramaciones excepcionales con motivo. Planificación de materiales los lunes.
- Una sola administradora. Búsqueda por cliente, Instagram y folio. Mantener estética cálida de la marca, crema, rosa, lila y café, tarjetas redondeadas, controles táctiles y formularios compactos. Evitar ventanas adicionales para pedidos manuales.

## Mapa mínimo del proyecto

Next.js App Router, React, TypeScript, Node 24, PostgreSQL en Neon con `pg`, validación Zod y Vercel. Rutas relativas a la raíz.

| Tarea | Archivos de entrada |
|---|---|
| Catálogo y personalización | `app/catalog.tsx`, `app/lamparas.ts`, `app/colores.json` |
| Checkout, región y comuna | `app/quote-dialog.tsx`, `app/delivery.ts`, `app/comunas.json` |
| Crear pedido y conectar Neon | `app/api/pedidos/route.ts`, `app/db.ts` |
| Abrir Checkout Pro | `app/open-checkout.ts`, `app/api/mercadopago/checkout/route.ts`, `app/gestion/pedidos/abono/route.ts` |
| Firma, API y conciliación | `app/mercadopago.ts`, `app/api/mercadopago/webhook/route.ts`, `app/reconcile-payment.ts` |
| Estado derivado y retorno | `app/payment-stage.ts`, `app/pago/page.tsx`, `app/pago/retry.tsx` |
| Sesión privada | `app/gestion/auth.ts`, `app/gestion/credentials.ts` |
| Panel bajo `app/gestion/pedidos/` | `desk.tsx` resumen, lista y agenda · `page.tsx` detalle · `production.tsx` controles · `actions.ts` operaciones · `workshop.ts` fechas · `stage.tsx` etapas · `deposit-sync.tsx` sincronización · `workshop.css` estilos |
| Alta manual y edición | `app/gestion/pedidos/nuevo/`, `app/gestion/pedidos/tone-editor.tsx`, `app/gestion/pedidos/quote-price.tsx` |

### Arranque y verificación

Ejecuta en la raíz del repositorio. Si HEAD está desacoplado o la rama local está atrasada, comprueba `origin/evolution` antes de editar. Evita sobrescribir cambios locales.

```bash
git status -sb
git fetch origin evolution
git log -1 --oneline origin/evolution
git diff --stat 734fe60..origin/evolution
node -v
npm ci
npm run dev
```

En otra terminal, para verificar cambios:

```bash
node --test tests/*.test.mjs
npm run typecheck
npm run build
git diff --check
```

En el corte pasaron 9 pruebas en `tests/admin-credentials.test.mjs`, `tests/mercadopago.test.mjs` y `tests/workshop-calendar.test.mjs`. Las simulaciones adicionales con PGlite se hicieron en archivos temporales externos al repositorio. Para cambios de base, recrear una base aislada con las migraciones y repetir integración. Comprobar el commit desplegado en Vercel y el dominio de desarrollo.

## Configuración privada y datos

En Vercel, revisar **Preview → evolution**. Una variable de rama tiene prioridad sobre la general de Preview. Tras editar variables, generar un despliegue nuevo. Mantener los valores privados fuera de Git y del chat.

| Variable | Contenido |
|---|---|
| `DATABASE_URL` | Conexión Neon de la rama de pruebas `preview`, base `neondb`. Verificar que la rama siga vigente. Producción usa su propia conexión. |
| `ORDER_ADMIN_PASSWORD` | Contraseña privada, mínimo 8 caracteres, mayúscula y signo. |
| `ORDER_ADMIN_SESSION_SECRET` | Secreto aleatorio independiente, mínimo 32 caracteres. |
| `MP_SANDBOX` | `true`. El código actual deshabilita Mercado Pago en Vercel Production. |
| `MP_ACCESS_TOKEN` | Access Token de prueba de la aplicación activa de Checkout Pro. |
| `MP_COLLECTOR_ID` | ID numérico del vendedor de prueba de esa aplicación. Solo dígitos. |
| `MP_BASE_URL` | `https://dev.fdefrancisca.cl` |
| `MP_WEBHOOK_SECRET` | Firma secreta del webhook de prueba de la misma aplicación. |

Migraciones SQL ordenadas `db/migrations/001` a `008`. El dueño confirmó haber aplicado la 008 en Neon de pruebas. Verificar el esquema antes de aplicar pendientes. Varias migraciones no son repetibles. Tablas principales: `public.orders`, `public.deposit_checkouts`, `public.mp_payments`. El historial está en `orders.history` (JSONB). La 008 agrega `queued` y `production_started_on`. Conservar pedidos y secuencias.

Consulta de diagnóstico de solo lectura en Preview. Cambiar los folios según el caso. Puede haber varias filas para distintos intentos.

```sql
SELECT o.order_number, o.status, o.production_stage, o.deposit_clp,
       o.deposited_on, o.production_started_on, o.delivery_date, o.color_deadline,
       o.item_clp + o.shipping_clp + o.adjustment_clp
         - coalesce(o.deposit_clp, 0) - o.balance_received AS saldo_clp,
       c.amount AS abono_esperado, p.status AS estado_mp, p.applied
FROM public.orders o
LEFT JOIN public.deposit_checkouts c ON c.order_id = o.id
LEFT JOIN public.mp_payments p ON p.checkout_id = c.id
WHERE o.order_number IN (18, 19)
ORDER BY o.order_number, p.approved_at DESC NULLS LAST;
```

## Mercado Pago y diagnóstico

- Integración activa: Checkout Pro con API de Orders, `POST /v1/orders`, `checkout_url` y `GET /v1/orders/{id}`. Se conserva compatibilidad con pagos numéricos. Las tarjetas se introducen en Mercado Pago. Usar comprador y vendedor de prueba distintos de Chile.
- Webhook de prueba: `https://dev.fdefrancisca.cl/api/mercadopago/webhook`. Revisar eventos Order (Mercado Pago) y Pagos (legacy). Retorno `/pago?checkout=<uuid>`. La URL de regreso por sí sola nunca acredita dinero.
- El servidor verifica firma del webhook, consulta al proveedor, valida entorno, vendedor, CLP, referencia e importe y aplica el abono en transacción. Conservar idempotencia, bloqueo y control de revisión. Un checkout por pedido. La recuperación reutiliza el folio.
- Respaldo de conciliación al volver, abrir detalle y consultar pedidos visibles del panel cada 60 segundos. Para aislar el webhook, cerrar panel y permanecer en Mercado Pago tras aprobar. En Vercel buscar `MP resultado de abono` con `origin=webhook` y `applied=true`. `origin=consulta` significa recuperación posterior.
- El estado comercial combina `quote_requested` o `quote_ready`, registros de pagos y `production_stage` (`queued → making → ready → delivered`). `review` y `rejected` son estados derivados. Una revisión activa tiene prioridad sobre rechazos previos. Esperar confirmación antes de reintentar. Mantener bloqueado un segundo cobro si ya se pagó.
- Diagnóstico: `MP estado de orden`, `MP estado de retorno`, `MP validación de orden`, `MP conciliación SQL`. Un 201 al crear indica orden creada. Para saber si se pagó, mirar transacciones y conciliación. El 422 histórico de FF-13 se resolvió corrigiendo el formato numérico de `MP_COLLECTOR_ID`. Un ID `ORDTST…` identifica la orden y un número identifica una operación.
- Pruebas sandbox confirmadas por el dueño: aprobación APRO, webhook autónomo, FF-13 acreditado en cola, FF-18 rechazo FUND y recuperación APRO, FF-19 rechazo del emisor. **CONT produjo `failed/rejected_by_issuer` y `action_required/waiting_retry` en FF-19**. El escenario pendiente real sigue abierto. El portal mostró R$ en una vista, pero el evento indicó CLP.
- Solo en simulación local: revisión activa con intento fallido previo, bloqueo de reintento, abandono sin fecha, duplicados de notificación, firma inválida y discrepancias de vendedor o importe. Revalidar seguridad y concurrencia antes de producción.

### Feedback de acciones y compra

Se revisó la guía `web-animation-design` de Vercel. Se aplicó feedback discreto al envío manual del panel y a la solicitud y apertura de Mercado Pago en la tienda. El visto bueno indica que el mensaje entró a la cola. Las animaciones respetan movimiento reducido. No se modificaron pagos ni destinatarios.

Tipos, 27 pruebas y compilación webpack aprobados. Pendiente revisar visualmente en Preview desde iPhone y escritorio.

### Checkout dedicado y celular completo

La tienda abre `/checkout` con modelo y códigos de tonos validados. El resumen y formulario usan la página completa, con adaptación móvil y enlace de regreso a la selección. El celular acepta el número chileno completo con o sin prefijo y se normaliza a `+569` antes de enviarlo. La validación del servidor se mantiene.

Tipos, 29 pruebas y compilación webpack aprobados. La prueba HTTP local no pudo conectar desde la herramienta. Pendiente comprobar navegación y presentación en Preview, especialmente en iPhone.

### Carrito de lámparas personalizadas

El catálogo permite agregar hasta 10 lámparas, editar tonos y modelo, duplicar y quitar desde un carrito lateral. En móvil ocupa la pantalla. El checkout agrupa las selecciones en un folio, un abono del 50 % sobre las lámparas y un despacho al saldo. Las cotizaciones a medida siguen por separado. Los precios se reconstruyen en el servidor.

Los pedidos múltiples conservan cada selección en `lamp_variant.items`. El taller muestra y permite editar los tonos de cada lámpara. Fabricación y entrega avanzan juntas por folio. Las analíticas cuentan modelos y tonos por lámpara.

Tras desplegar el código, aplicar una vez `db/migrations/021_cart_email_snapshots.sql` en Neon antes de probar correos múltiples. La migración amplía los datos de nuevos eventos y conserva la versión 6 compatible con el código anterior. No modifica pedidos existentes. Si Preview comparte la base con producción, revisar el impacto del disparador antes de aplicarla. Pendiente verificar el flujo real en Preview con dos lámparas y pago sandbox.

Tipos, pruebas y compilación webpack verificados. El navegador no pudo conectar al servidor local, por lo que falta la revisión visual del nuevo carrito en Preview.

## Antes de producción

Comprobar el flujo administrativo de extremo a extremo, estados pendientes y reintentos reales, manejo de reembolsos y contracargos, protección de sesión y acciones, límites de solicitudes, secretos, privacidad de logs, permisos de Neon, copias y recuperación. Verificar tarifas definitivas, conciliación y credenciales de producción. La salida a producción requiere trabajo de código para separar pruebas y cobros reales y autorización del dueño. No basta con cambiar una variable.

Actualiza esta guía tras cada hito con el último commit, decisiones, pruebas y el siguiente paso. Evita acumular conversaciones completas.

### Navegación y blog

La tienda incorpora navegación de escritorio y una barra inferior móvil con marca centrada, catálogo, blog, lámpara y carrito. Los accesos móviles a lámpara y carrito usan iconos con nombres accesibles. El checkout mantiene una navegación reducida y el regreso a la selección encima del título.

El blog permite crear, editar, guardar como borrador y publicar artículos de texto desde `/gestion/blog`. El acceso está disponible en el menú del taller y en Mi cuenta para móvil. Las rutas públicas son `/blog` y `/blog/[slug]`. La edición comprueba la revisión para evitar sobrescribir cambios simultáneos.

Aplicar una vez `db/migrations/022_blog_posts.sql` en la base de Preview para habilitar la escritura. Revisar si la base es compartida antes de aplicarla. Tipos, 35 pruebas y compilación webpack aprobados. En Preview se comprobaron visualmente la navegación de escritorio, el blog vacío, la barra móvil y el checkout a 390 px. Se retiró la lámpara de prueba del carrito sin crear pedidos. Pendiente aplicar la migración y verificar la publicación de un artículo desde el panel.

### Revista del taller

La portada del blog presenta un artículo destacado, una invitación al catálogo y tarjetas recientes con búsqueda y categorías. El panel permite asignar categoría, destacar y subir una portada JPG, PNG o WebP de hasta 3 MB. Las portadas se procesan a WebP y solo son públicas para artículos publicados. Sin portada se muestra una ilustración de lámpara.

Aplicar `023_blog_editorial.sql` después de `022_blog_posts.sql` en la base correspondiente a Preview. Tipos, 35 pruebas y compilación webpack aprobados. Pendiente verificar publicación y carga de portada con la migración aplicada.

Se verificó visualmente la portada inicial en Preview a tamaño de escritorio y 390 px. La revisión de artículos publicados y fotografías requiere aplicar la migración y publicar desde el panel.

### Interacciones de la revista

Se reemplazó el fondo texturizado del blog por superficies continuas de papel. Los filtros se ajustan en varias filas sin recortar el foco y la búsqueda oculta correctamente su etiqueta accesible. La búsqueda y las categorías filtran localmente, conservan la URL y responden al historial del navegador. Se incorporaron transiciones breves, indicadores de navegación, esqueletos de carga y estado de guardado en el panel. Se respeta la preferencia de movimiento reducido.

Tipos, 35 pruebas y compilación webpack aprobados. Pendiente revisar las interacciones en Preview.

En Preview se verificaron el fondo, el estado de categoría, búsqueda, historial y lectura de un artículo publicado. Se observó el esqueleto durante la navegación.

### Marca y navegación móvil

El monograma de la navegación y el checkout recupera el fondo café de la marca. La barra móvil incorpora etiquetas visibles para Mi lámpara y Carrito, además de Inicio bajo el logo centrado. Se mantiene el contador del carrito y el área segura inferior.

Se añadió el enlace de contacto `contacto@fdefrancisca.cl` al pie del catálogo.

### Pendientes de revisión

- Chequear todos los procesos como cliente y aprobar el recorrido visual.
- Revisar el panel de administrador.
