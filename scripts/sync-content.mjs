// Pipeline de compilación estática: lee las publicaciones del CMS con el token de servicio
// y las deja en public/content/snapshot.json para que el blog se compile como sitio estático.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

async function loadEnv() {
  try {
    const text = await readFile(new URL('../.env', import.meta.url), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
    }
  } catch { /* sin .env: se usan las variables del sistema */ }
}

await loadEnv();
const api = (process.env.CMS_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const token = process.env.BUILD_TOKEN || 'dev-build-token';

const res = await fetch(`${api}/api/v1/pipeline/snapshot`, { headers: { Authorization: `Bearer ${token}` } });
if (!res.ok) {
  console.error(`No se pudo leer la instantánea (${res.status}). Revisa CMS_API_URL y BUILD_TOKEN.`);
  process.exit(1);
}
const snapshot = await res.json();
await mkdir(new URL('../public/content/', import.meta.url), { recursive: true });
await writeFile(new URL('../public/content/snapshot.json', import.meta.url), JSON.stringify(snapshot, null, 2));
const posts = snapshot.documents.filter((d) => d.content_type === 'DEV_BLOG').length;
console.log(`Instantánea lista: ${posts} entradas del blog y ${snapshot.projects.length} proyectos destacados.`);
