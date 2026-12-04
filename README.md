# Muestrario de F de Francisca

Muestrario de tonos Cotton con simulador de lámpara, desarrollado con Next.js, React y TypeScript.

## Desarrollo

Usa Node.js 24 y npm.

```sh
npm ci
npm run dev
```

Abre `http://localhost:3000` o la ruta `/muestrario`. Ambas muestran el catálogo. Los tonos provienen de `app/colores.json` y la selección se guarda en el navegador.

```sh
npm run typecheck
npm run build
npm start
```

## Vercel

Importa el repositorio como proyecto **Next.js**, con la raíz del repositorio como **Root Directory** y Node.js 24.x. Deja que Vercel detecte el comando de instalación, el comando de compilación y el directorio de salida. Usa **Preview** para la rama `evolution`. Si el proyecto actual tiene ajustes específicos del sitio estático, importa esta rama en un proyecto de pruebas antes de cambiar la configuración del proyecto de producción.

El muestrario no requiere variables de entorno. El diseño de pedidos, almacenamiento y pagos se desarrolla en [el concepto de evolución](docs/evolution.md).

## Pedidos de cotización

El servidor ofrece `POST /api/pedidos`. Para probarla, crea una base
PostgreSQL de Preview independiente, aplica [las migraciones](db/migrations) en orden
con un rol de migración y configura `DATABASE_URL` en Vercel para Preview. Usa
una conexión con TLS y verificación de certificado, y un rol de aplicación
con acceso de inserción, lectura y actualización de `public.orders`.
Localmente, copia `.env.example` a `.env.local` con la URL de una base de pruebas.

Envía JSON con `name`, `email`, `phone` (formato `+569` y ocho dígitos) y
`codes` (de 1 a 12 códigos distintos en orden). Envía un UUID v4 en
`Idempotency-Key`. Conserva esa clave al reintentar el mismo pedido. Repetirla
con datos distintos devuelve 409. La respuesta devuelve `orderId` y
`status: "quote_requested"`. Los datos de contacto se conservan en la base.

Mantén la Preview protegida mientras se prueba. Antes de habilitar el endpoint
al público, configura límites de frecuencia para `POST /api/pedidos` en
el perímetro. La consulta de pedidos requiere acceso autorizado a la base.

El configurador envía `variantId` con el identificador de una variante o
`custom` junto a `requestedSize`. El servidor toma el precio de referencia
del catálogo y guarda una copia de la variante. Los pedidos antiguos conservan
su formato.

La pasarela elegida es **Mercado Pago Checkout Pro**. Esta versión guarda
cotizaciones. Para incorporar el pago, confirma el importe final en CLP y
las condiciones de despacho, guarda el total en el pedido y crea la preferencia
desde el servidor. Verifica la notificación y consulta el pago en Mercado Pago
antes de marcarlo como pagado. Activa primero las credenciales de prueba.

## Gestión interna de cotizaciones

Aplica también la migración `003_confirm_order_total.sql`. Configura
`DATABASE_URL` y `ORDER_ADMIN_PASSWORD` como variables privadas de la Preview,
limitadas a la rama de gestión. Elige una contraseña de al menos 8 caracteres, con una mayúscula y un signo.
Configura también `ORDER_ADMIN_SESSION_SECRET` como variable privada en el mismo
entorno y rama. Genera su valor una vez con `openssl rand -hex 32` o con un
gestor de contraseñas (al menos 32 caracteres aleatorios). Usa valores distintos
por entorno. Guarda las variables y vuelve a desplegar. El cambio de firma exige
iniciar sesión de nuevo. Abre `/gestion/pedidos` e ingresa en el formulario con el usuario `gestion`.
La sesión vence a las ocho horas o al cambiar la contraseña.
El panel requiere HTTPS fuera de pruebas locales. Usa «Cerrar sesión» al terminar. Conserva la protección de
Preview y configura un límite de intentos en el perímetro antes de habilitar
el panel públicamente. Esta credencial compartida es para revisión interna.

Busca el folio, confirma el precio de la lámpara y el costo de despacho
en pesos chilenos. Si el despacho es gratis, ingresa cero. El pedido queda
en `quote_ready` con el importe confirmado. Este paso todavía no genera
un enlace de Mercado Pago.
