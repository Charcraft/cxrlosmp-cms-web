# CXRLOSMP CMS · Frontend

Dos sitios en un mismo proyecto de React + TypeScript + Vite:

| Sitio | Ruta | Para quién |
| --- | --- | --- |
| **Consola del CMS** | `/` | Solo yo: administro la landing, el blog y mis negocios y proyectos |
| **Blog SNS** | `/blog/` | Visitantes: mi blog personal con el estilo del chat del celular de Persona 5 Royal |

Ambos usan el **mismo renderizador** (`src/render/`), así la vista previa del editor es idéntica a lo que se publica.

API: repositorio `cxrlosmp-cms-api`.

**En línea:** [blog](https://cxrlosmpserver.tail499242.ts.net:10000/cms/blog/) · [consola](https://cxrlosmpserver.tail499242.ts.net:10000/cms/) · [API](https://cxrlosmpserver.tail499242.ts.net:10000/cms/docs) · [mockups en Figma](https://www.figma.com/design/wHinyRXo7rkz91wD7dU4Oa/CMS-CXRLOSMP---Mockups)

## Correr en local

```bash
npm install
cp .env.example .env          # VITE_API_URL, CMS_API_URL, BUILD_TOKEN
npm run dev                   # http://localhost:5173  (consola)
                              # http://localhost:5173/blog/  (blog)
```

Necesita la API corriendo en `http://localhost:8000`. Acceso local: `admin@cxrlosmp.dev` / `admin-local`.

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run sync` | Pipeline estático: lee `/api/v1/pipeline/snapshot` con `BUILD_TOKEN` y escribe `public/content/snapshot.json` |
| `npm run build` | Verifica tipos y compila ambos sitios en `dist/` |
| `npm run build:blog` | `sync` + `build`: lo que corre el deploy hook al publicar |

## Consola

| Vista | Qué permite |
| --- | --- |
| Inicio de sesión | JWT de administrador; la sesión vive en `sessionStorage` |
| Panel | Publicados, borradores, entradas, proyectos desplegados, accesos rápidos y cambios recientes |
| Contenido | Lista con pestañas (Blog, Landing, Currículum), filtro por estado y búsqueda |
| Crear / editar documento | Vista **separada** con formulario a la izquierda y **vista previa en vivo** a la derecha (WebSocket `live-preview`, con reconexión). Bloques que se agregan, ordenan y quitan; validación del contrato de metadatos antes de publicar; ciclo Borrador → Revisión → Publicado → Archivado; observaciones del agente; visitas medidas de lo publicado; aviso de cambios sin guardar; `Ctrl + S` |
| Estadísticas | Dinero, visitas, sitios y código, con periodo y filtro por negocio. Solo datos registrados o medidos; cada gráfica tiene su tabla. |
| Tareas | Pendientes con fecha y negocio. |
| Agente y MCP | Conversación con aprobación de cambios, llaves para clientes MCP y bitácora. |
| Vista previa completa | El documento a pantalla completa; en el blog se puede reproducir como chat |
| Negocios y proyectos | Tarjetas filtrables y una vista separada para crear/editar (estado, enlaces, stack, mostrar en la landing) |
| Plantillas | Reglas de cada tipo de contenido (contrato de metadatos y si lo publicado se puede editar) |

Cada mutación manda `Idempotency-Key` (`crypto.randomUUID()`), así un doble clic o un reintento no duplica nada.

## Blog SNS (Persona 5 Royal)

- Lista de conversaciones dentro de un teléfono inclinado, con filtros por etiqueta y la fecha al estilo del calendario del juego.
- Cada entrada es un chat: los mensajes llegan uno por uno con burbuja de "escribiendo…" y sonido. Avanzas con clic, `Espacio`, `Enter`, `↓` o el botón **○ Siguiente**. También hay modo **Leer todo**.
- Los temas (`HEADING`) son respuestas blancas a la derecha; los destacados son dorados; el código va en burbuja con su lenguaje.
- Transición de barrido rojo, sonidos de la landing (`hover.wav`, `click.wav`) y efectos sintetizados con WebAudio. Botón para silenciar (se recuerda).
- Respeta `prefers-reduced-motion` y es navegable con teclado.

## Estilo

Mismos tokens que mi landing: rojo `#D92323`, dorado `#F2E852`, fondo `#0A0A0F`, azul `#00B4FF`, rosa `#FF6B9D`; tipografías Pixelated MS Gothic, Noto Sans JP y JetBrains Mono; cortes diagonales y sombras duras.

## Estructura

```
src/
  api/          cliente HTTP tipado y modelos del contrato
  shared/       tokens.css y sonido
  render/       SnsThread (chat), LandingView, DocumentRender  ← compartido
  admin/        consola: Layout, ui, BlockEditor, pages/, viewmodels/
  blog/         BlogApp y estilos del blog
scripts/sync-content.mjs   pipeline estático
```

El editor sigue MVVM: `viewmodels/useDocumentEditor.ts` tiene el estado, la validación, las acciones del ciclo y el WebSocket; `pages/DocumentEditorPage.tsx` solo dibuja.

## Despliegue

`vercel.json` redirige las rutas de la consola a `index.html` y deja `/blog/` como sitio aparte. Configura `VITE_API_URL` con la URL pública de la API y usa `npm run build:blog` como comando de compilación.

### Servidor propio

El sitio en línea corre con Docker Compose (`deploy/docker-compose.yml` del repositorio de la API). Este repositorio aporta:

- `Dockerfile` y `deploy/builder.mjs`: compilan el sitio al arrancar y cada vez que la API avisa una publicación. Si una compilación falla, sigue en línea la anterior.
- `deploy/nginx.conf`: sirve la consola y el blog en `/cms/`, pasa la API por el mismo origen y limita los intentos de inicio de sesión.

`VITE_BASE` define la ruta base (`/cms/`) y `VITE_API_URL` acepta una ruta del mismo sitio (`/cms`).
