# Regálame

Regálame es una aplicación en español para preparar una lista de regalos navideños. Puedes agregar y editar hasta 30 regalos desde la portada sin crear una cuenta. La lista se guarda automáticamente en IndexedDB en el mismo navegador y dispositivo. Borrar los datos del sitio puede eliminarla.

## Desarrollo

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

## Publicación

Ejecuta `npm run build` y publica todo el contenido de `out/` en la raíz del dominio, incluida la carpeta `_next/`. El alojamiento solo necesita servir archivos estáticos. Para inspeccionar el resultado localmente, ejecuta `npm run preview` y abre la raíz en el navegador.

## Verificación de la [issue #2](https://github.com/davidmariolc/regalame/issues/2)

El 17 de diciembre de 2026, con Node.js 24.13.0 y npm 11.21.0, pasaron `npm ci`, `npm run lint`, `npm run format:check`, `npm run check`, `npm run typecheck` y `npm run build`. Next.js prerenderizó la ruta `/`.

En Chromium pasaron las dos pruebas de `npm test` a 390 × 844 y 1440 × 900. Desde el servidor de archivos se comprobaron el título, el idioma, el encabezado, el color de fondo y la ausencia de desbordamiento horizontal. La ayuda se abrió y se cerró sin errores de hidratación, de consola ni de carga de recursos.
