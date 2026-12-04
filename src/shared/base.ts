// Ruta base del sitio ('/' en local, '/cms/' en el servidor). La define VITE_BASE al compilar.
export const BASE = import.meta.env.BASE_URL;
export const asset = (path: string) => BASE + path.replace(/^\//, '');
