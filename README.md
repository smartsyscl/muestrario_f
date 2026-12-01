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
