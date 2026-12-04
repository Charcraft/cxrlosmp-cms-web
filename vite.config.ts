import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Las rutas de la consola (/documentos, /proyectos…) son del enrutador de React:
// en desarrollo se sirven con index.html; /blog/ tiene su propia página.
const consoleFallback = (): Plugin => {
  const rewrite: Connect.NextHandleFunction = (req, _res, next) => {
    const url = req.url ?? '/';
    const path = url.split('?')[0];
    const isAsset = path.includes('.') || path.startsWith('/@') || path.startsWith('/src/') || path.startsWith('/node_modules/');
    if (!isAsset && !path.startsWith('/blog') && req.headers.accept?.includes('text/html')) req.url = '/index.html';
    next();
  };
  return {
    name: 'console-fallback',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  };
};

// Dos sitios en un mismo proyecto: la consola del CMS (/) y el blog (/blog/).
// Comparten el renderizador, así la vista previa del CMS es idéntica a lo publicado.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), consoleFallback()],
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: { cms: resolve(__dirname, 'index.html'), blog: resolve(__dirname, 'blog/index.html') },
    },
  },
  server: { port: 5173 },
});
