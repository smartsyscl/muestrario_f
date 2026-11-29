# Muestrario Digital · F de Francisca

Proyecto web estático, ligero y portátil para mostrar la carta de colores reales de **F de Francisca**.

## Estructura de archivos
- `index.html`: Estructura principal del muestrario.
- `styles.css`: Estilos responsive con tipografía **Archivo** y estética cálida de marca.
- `app.js`: Lógica de filtros por gama, búsqueda por nombre/código, contraste automático de texto y selección para WhatsApp.
- `colores.json`: Base de datos editable con los 42 tonos extraídos del muestrario, códigos oficiales y valores HEX reales.
- `netlify.toml`: Configuración de rutas para soportar `/muestrario` en Netlify.

## Cómo actualizar colores o stock
Edita `colores.json`:
- Para marcar un tono como agotado: cambia `"disponible": true` a `"disponible": false`.
- Para destacar un tono nuevo: agrega `"etiqueta": "NUEVO"`.
- Para configurar tu número de WhatsApp: reemplaza `"whatsapp": "56900000000"` por tu número con código de país (sin `+`).

## Despliegue en Netlify
1. Arrastra esta carpeta directamente a **Netlify Drop** o conéctala vía GitHub.
2. En Netlify > *Domain management*, vincula `fdefrancisca.cl` (o `muestrario.fdefrancisca.cl`).
3. Cuando lances el e-commerce en **Jumpseller** o **Shopify**, puedes reutilizar `colores.json` y el bloque de tarjetas directamente dentro de una página personalizada en Liquid.
