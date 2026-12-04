// Estructura de la consola: barra lateral estilo menú de Persona y sesión obligatoria.
import { asset } from '../shared/base';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { session } from '../api/client';
import { play, soundState } from '../shared/sound';

export function RequireSession() {
  const location = useLocation();
  const [, force] = useState(0);
  useEffect(() => {
    const onLogout = () => force((n) => n + 1);
    window.addEventListener('cms:logout', onLogout);
    return () => window.removeEventListener('cms:logout', onLogout);
  }, []);
  if (!session.token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

const NAV = [
  { to: '/', label: 'Panel', hint: 'Resumen', end: true },
  { to: '/documentos', label: 'Contenido', hint: 'Blog y landing', end: false },
  { to: '/proyectos', label: 'Negocios y proyectos', hint: 'Lo que despliegas', end: false },
  { to: '/estadisticas', label: 'Estadísticas', hint: 'Dinero, visitas y sitios', end: false },
  { to: '/tareas', label: 'Tareas', hint: 'Pendientes', end: false },
  { to: '/agente', label: 'Agente y MCP', hint: 'Pídelo en una frase', end: false },
  { to: '/plantillas', label: 'Plantillas', hint: 'Reglas por tipo', end: false },
];

const BLOG_URL = (import.meta.env.VITE_BLOG_URL as string | undefined) || asset('blog/');
const LANDING_URL = 'https://cxrlosmp-landing.vercel.app';

export function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [muted, setMuted] = useState(soundState.muted);
  useEffect(() => {
    const off = soundState.subscribe(setMuted);
    return () => void off();
  }, []);

  // En el teléfono el menú es una fila que se desliza: deja a la vista la sección actual.
  useEffect(() => {
    document.querySelector('.side-link.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  // Marca este navegador como tuyo: el blog no cuenta tus propias visitas.
  useEffect(() => localStorage.setItem('cms.owner', '1'), []);

  const logout = () => {
    play('back');
    session.clear();
    navigate('/login');
  };

  return (
    <div className="shell">
      <a className="skip" href="#main">Saltar al contenido</a>
      <aside className="side">
        <div className="side-brand">
          <span className="side-c">C</span>
          <span>CXRLOSMP<em>CMS</em></span>
        </div>
        <nav className="side-nav" aria-label="Secciones">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="side-link"
              onMouseEnter={() => play('hover')}
              onClick={() => play('click')}
            >
              <span className="side-link-label">{item.label}</span>
              <span className="side-link-hint">{item.hint}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-sites">
          <p>Sitios</p>
          <a href={BLOG_URL} target="_blank" rel="noreferrer" onMouseEnter={() => play('hover')}>Ver blog ↗</a>
          <a href={LANDING_URL} target="_blank" rel="noreferrer" onMouseEnter={() => play('hover')}>Ver landing ↗</a>
        </div>
        <div className="side-foot">
          <button type="button" className="side-sound" onClick={() => soundState.toggle()} aria-pressed={!muted}>
            Sonido {muted ? 'off' : 'on'}
          </button>
          <button type="button" className="side-logout" onClick={logout}>Salir</button>
        </div>
      </aside>
      <main id="main" className="main">
        <Outlet />
      </main>
    </div>
  );
}
