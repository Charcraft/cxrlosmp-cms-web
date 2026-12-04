// Pipeline estático: compila el sitio al arrancar y cada vez que la API avisa una publicación.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readdir, rename, rm, symlink } from 'node:fs/promises';

const SITE = process.env.SITE_DIR || '/srv/site';
const run = (cmd, args) =>
  new Promise((ok, fail) => {
    spawn(cmd, args, { stdio: 'inherit' }).on('error', fail).on('exit', (c) => (c === 0 ? ok() : fail(new Error(`${cmd} terminó con ${c}`))));
  });

let building = false;
let again = false;
let last = { ok: false, at: null };

async function build() {
  if (building) { again = true; return; }
  building = true;
  const slot = `build-${Date.now()}`;
  try {
    await run('node', ['scripts/sync-content.mjs']);
    await run('npx', ['vite', 'build', '--outDir', `${SITE}/${slot}`, '--emptyOutDir']);
    // Cambio atómico: nginx sigue el enlace "current"; la versión anterior se borra al final.
    await rm(`${SITE}/next`, { force: true });
    await symlink(slot, `${SITE}/next`);
    await rename(`${SITE}/next`, `${SITE}/current`);
    for (const old of await readdir(SITE)) {
      if (old.startsWith('build-') && old !== slot) await rm(`${SITE}/${old}`, { recursive: true, force: true });
    }
    last = { ok: true, at: new Date().toISOString(), slot };
  } catch (err) {
    console.error('Compilación fallida; el sitio anterior sigue en línea:', err.message);
    await rm(`${SITE}/${slot}`, { recursive: true, force: true });
    last = { ...last, ok: false };
  } finally {
    building = false;
    if (again) { again = false; void build(); }
  }
}

let timer;
createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/hook') {
    req.resume();
    clearTimeout(timer);
    timer = setTimeout(build, 1500); // junta avisos seguidos en una sola compilación
    res.writeHead(202).end();
  } else if (req.url === '/health') {
    res.writeHead(last.slot ? 200 : 503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: last.ok, at: last.at, building }));
  } else res.writeHead(404).end();
}).listen(3000, () => void build());
