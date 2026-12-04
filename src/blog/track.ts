// Medición propia y sin cookies: una visita por entrada abierta y el tiempo que estuvo a la vista.
// No cuenta al dueño del CMS (su navegador queda marcado al iniciar sesión) ni a quien pide no ser medido.
const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000';
const enabled = () =>
  import.meta.env.PROD && !localStorage.getItem('cms.owner') && navigator.doNotTrack !== '1'
  && !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;

const send = (body: Record<string, unknown>) =>
  void fetch(`${API}/api/v1/public/visit`, { method: 'POST', body: JSON.stringify({ site: 'blog', ...body }), keepalive: true }).catch(() => undefined);

let firstView = true;

/** Empieza a medir una página y devuelve la función que la cierra. */
export function trackView(path: string): () => void {
  if (!enabled()) return () => undefined;
  const id = crypto.randomUUID();
  let visible = 0;
  let since = document.visibilityState === 'visible' ? Date.now() : 0;
  // Un instante de espera evita contar a quien solo pasa de largo con "atrás".
  let sent = false;
  const timer = window.setTimeout(() => {
    sent = true;
    send({ id, path, ref: firstView ? document.referrer.slice(0, 500) : '' });
    firstView = false;
  }, 800);
  const flush = () => {
    if (since) visible += Date.now() - since;
    since = 0;
    const seconds = Math.round(visible / 1000);
    if (sent && seconds > 0) send({ id, path, seconds });
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush();
    else since = Date.now();
  };
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    flush();
  };
}
