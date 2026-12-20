# Desarrollo de Regalitos

[Volver al README](../README.md) · [Comandos](#comandos) · [Importación por enlace](#importar-regalos-de-tiendas-con-cors-restringido) · [Publicación](#publicación)

## Entorno local

Usa Node.js 22.18 o posterior y npm. El archivo `package-lock.json` fija el árbol de dependencias. Consérvalo en Git junto a `package.json`.

```sh
npm ci
npm run dev
```

Abre [localhost:3000](http://localhost:3000). La página raíz está en `src/app/page.tsx`. Usa el App Router de Next.js, TypeScript, Tailwind CSS, shadcn/ui y Motion. La fuente Nunito y las ilustraciones se sirven desde el propio sitio.

Los componentes de cliente también se prerenderizan. Accede a las API del navegador, como IndexedDB, dentro de un efecto o de un manejador de eventos. Evita leerlas al importar módulos o durante el renderizado inicial.

## Comandos

| Comando | Función |
| --- | --- |
| `npm run check` | Verifica lint, formato y organización de importaciones con Ultracite y los ajustes de Biome para React y Next.js. |
| `npm run lint` | Ejecuta las reglas de lint de Biome. |
| `npm run format:check` | Comprueba el formato sin escribir archivos. |
| `npm run format` | Aplica el formato. |
| `npm run typecheck` | Genera los tipos de rutas y comprueba TypeScript sin emitir JavaScript. |
| `npm run build` | Compila y exporta el sitio estático en `out/`. |
| `npm run preview` | Sirve la exportación existente en [127.0.0.1:4173](http://127.0.0.1:4173). |
| `npm test` | Vuelve a compilar y prueba la exportación con Playwright en móvil y escritorio. |

Antes de la primera prueba, instala Chromium con `npx playwright install chromium`. Playwright inicia y detiene su propio servidor de archivos en el puerto 4174, independiente de la vista previa.

## Importar regalos de tiendas con CORS restringido

La opción «Pegar un enlace» de la portada inicia la importación al pegar o enviar una dirección válida. Si se pega otra dirección válida durante esa misma importación, se consultan los datos del nuevo enlace.

Al anotar un regalo a mano o editar uno guardado, «Enlace de compra» es opcional. Escribir o pegar una dirección conserva los demás datos y no genera consultas. Al guardar, el navegador comprueba que la dirección tenga un formato válido y empiece por `http://` o `https://`.

Regalitos puede consultar los metadatos de Falabella Perú, Oechsle, H&M Perú y Ripley Perú a través de un servicio de Node.js. Para probarlo localmente, ejecuta estos comandos en terminales distintas.

```sh
REGALAME_ORIGIN=http://127.0.0.1:3000 npm run gift-metadata
NEXT_PUBLIC_GIFT_METADATA_URL=http://127.0.0.1:4175/gift-metadata npm run dev -- --hostname 127.0.0.1
```

Abre `http://127.0.0.1:3000`. Si la tienda rechaza la consulta, puedes guardar el enlace y completar el regalo manualmente.

En producción, Vercel ejecuta la función `/api/gift-metadata` con `REGALAME_ORIGIN` igual al origen público del sitio. La variable del repositorio `NEXT_PUBLIC_GIFT_METADATA_URL` apunta a esa función y GitHub Actions la incorpora en la compilación estática. Si la variable está vacía, el sitio intenta la lectura directa desde el navegador.

## Publicación

Ejecuta `npm run build` y publica todo el contenido de `out/` en la raíz del dominio, incluida la carpeta `_next/`. El alojamiento solo necesita servir archivos estáticos. Para inspeccionar el resultado localmente, ejecuta `npm run preview` y abre la raíz en el navegador.

### GitHub Pages

En **Settings → Pages** del repositorio, selecciona **GitHub Actions** como origen de publicación. Configura el dominio definitivo y sus registros DNS. Cuando GitHub emita el certificado, activa **Enforce HTTPS**. La lista de cada persona se guarda en el navegador y queda asociada a ese dominio. [Configurar un dominio personalizado en GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

El flujo **Publicar Regalitos** se ejecuta con cada push a `main`. Instala con `npm ci`, comprueba lint, formato y tipos, y ejecuta `npm test`, que compila y prueba la exportación. Si todo pasa y Pages tiene el dominio con HTTPS activo, publica el mismo `out/` que se probó. Para iniciar el primer despliegue después de configurar el dominio, también puedes ejecutar el flujo manualmente desde **Actions** sobre `main`.

La ejecución exitosa en **Actions** muestra el commit y la URL que se publicaron. Para volver a una versión anterior, abre su ejecución exitosa y elige **Re-run all jobs**. GitHub vuelve a ejecutar el flujo con el mismo commit durante los primeros 30 días. Si la ejecución es más antigua, revierte en `main` los cambios posteriores a la versión que quieres restaurar para que el flujo la vuelva a publicar. [Volver a ejecutar un flujo de GitHub Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs)

## Historial de verificaciones

Estas notas describen las versiones probadas en diciembre de 2026. La interfaz actual comparte imágenes PNG y ofrece una descarga en PNG o ZIP. Las referencias a PDF y a la copia de enlaces corresponden a versiones anteriores.

### Verificación de la [issue #2](https://github.com/davidmariolc/regalitos/issues/2)

El 17 de diciembre de 2026, con Node.js 24.13.0 y npm 11.21.0, pasaron `npm ci`, `npm run lint`, `npm run format:check`, `npm run check`, `npm run typecheck` y `npm run build`. Next.js prerenderizó la ruta `/`.

En Chromium pasaron las dos pruebas de `npm test` a 390 × 844 y 1440 × 900. Desde el servidor de archivos se comprobaron el título, el idioma, el encabezado, el color de fondo y la ausencia de desbordamiento horizontal. La ayuda se abrió y se cerró sin errores de hidratación, de consola ni de carga de recursos.

### Verificación de la [issue #8](https://github.com/davidmariolc/regalitos/issues/8)

El 18 de diciembre de 2026 se probó la exportación estática en estos entornos.

| Entorno | Menú de compartir | Resultado |
| --- | --- | --- |
| Chromium 160.0.8195.19 en macOS, Playwright a 390 × 844 y 1440 × 900 | Web Share API simulada | Se crearon siete regalos con una importación correcta y otra fallida. Tras recargar, reordenar y cambiar de plantilla, el navegador recibió dos PNG de 1080 × 1350 o un PDF de dos páginas. Se verificaron la cancelación, el ZIP de dos imágenes cuando el dispositivo solo admite un archivo y la descarga del PDF. |
| Safari 27.0.1 en macOS 27.0.1 | Menú nativo | El menú mostró dos imágenes o un documento PDF. Al cancelar, se conservó la vista previa y siguió disponible la descarga. |
| Safari en iOS 26.4.1, iPhone 17 Pro en Xcode Simulator | Hoja nativa de iOS | Con los controles táctiles se cambió de plantilla y se prepararon ambos formatos. La hoja mostró dos imágenes y la vista de impresión del PDF mostró sus dos páginas. Al cerrar la hoja, la vista previa siguió disponible. |

Se usaron listas de prueba locales en Safari y se canceló antes de enviar a un destinatario. En Playwright se comprobó el orden de los enlaces copiados, el aviso de lista sin enlaces, la selección manual cuando falla el portapapeles y la navegación con Tab, Enter y Escape. También se verificó que un reordenamiento pendiente retira la copia anterior al guardarse y que un rechazo tardío del portapapeles respeta el foco. La prueba principal se ejecutó con movimiento reducido y la suite de exportación también cubrió una lista de 30 regalos y cinco páginas.
