# Evolución del muestrario de F de Francisca

El cliente elige sus tonos Cotton, los prueba en la lámpara y guarda la configuración como un pedido. El muestrario conserva la búsqueda, los filtros, la vista móvil y el orden de selección de los tonos.

## Primera versión

1. El cliente configura la lámpara y revisa sus tonos y su patrón.
2. Completa sus datos de contacto. El servidor valida los códigos y guarda la configuración con un número de pedido.
3. Si el producto tiene precio fijo, el servidor calcula el total en CLP y el cliente puede iniciar el pago. Si requiere cotización, F de Francisca confirma el importe y comparte un enlace de pago.
4. El cliente vuelve de la pasarela a una página de estado. El servidor verifica la transacción con el proveedor antes de marcar el pedido como pagado.

## Base técnica propuesta

| Componente | Propuesta |
| --- | --- |
| Sitio y servidor | Next.js y TypeScript en Vercel |
| Datos | PostgreSQL para catálogo, pedidos e intentos de pago |
| Configuración | Códigos de los tonos en orden, patrón y variante de lámpara. El pedido guarda una copia de estos datos y del importe confirmado |
| Pago | Una sola pasarela al inicio. Comparar Transbank Webpay Plus y Mercado Pago Checkout Pro según las condiciones de la cuenta comercial y sus opciones de prueba |
| Gestión | Panel autenticado para consultar pedidos y gestionar cotizaciones |

La aplicación usa el checkout alojado por la pasarela. Al confirmar, el servidor comprueba el identificador del pedido, el importe y la moneda. Las confirmaciones repetidas deben conservar el mismo estado sin registrar un segundo pago.

## Primer prototipo

Validar en móvil el flujo de elegir tonos, revisar la lámpara y ver un resumen de pedido. Usar los datos reales de colores y un estado de demostración sin cobro. Mantener la versión publicada en `master` durante la exploración.

La primera decisión comercial es qué determina el precio. Si depende del tamaño, del modelo o del tejido, el prototipo puede terminar en una solicitud de cotización hasta que estén definidas las reglas de precio.
