import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { TYPE_LABEL } from '../../api/types';
import { play } from '../../shared/sound';
import { Button, ErrorBox, fmtDate, Loading, PageHead, StatusBadge, useLoad, useToast } from '../ui';

const ICON = { error: '▲', aviso: '●', info: '○' };

export function DashboardPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api.dashboard());
  const landing = useLoad(() => api.documents({ content_type: 'LANDING_PAGE' }));

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Sin datos'} onRetry={reload} />;

  const s = data.documents_by_status;
  const p = data.projects_by_status;
  const landingId = landing.data?.[0]?.document_id;
  const stats = [
    { label: 'Publicados', value: s.PUBLICADO ?? 0, tone: 'red' },
    { label: 'Borradores', value: (s.BORRADOR ?? 0) + (s.EN_REVISION ?? 0), tone: 'gold' },
    { label: 'Entradas del blog', value: data.documents_by_type.DEV_BLOG ?? 0, tone: 'white' },
    { label: 'Proyectos desplegados', value: p.DESPLEGADO ?? 0, tone: 'blue' },
  ];

  const download = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await api.exportAll(), null, 2)], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: `cms-cxrlosmp-${new Date().toLocaleDateString('en-CA')}.json` }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  return (
    <>
      <PageHead kicker="Bienvenido de vuelta" title="Panel">
        <Button onClick={() => void download()} title="Contenido, proyectos, movimientos y tareas en un archivo JSON">Descargar respaldo</Button>
      </PageHead>
      {data.attention.length > 0 && (
        <ul className="attention" aria-label="Necesita tu atención">
          {data.attention.map((a) => (
            <li key={a.texto} className={`is-${a.nivel}`}>
              <Link to={a.ruta} onMouseEnter={() => play('hover')}><i aria-hidden="true">{ICON[a.nivel]}</i>{a.texto}</Link>
            </li>
          ))}
        </ul>
      )}
      <section className="stats" aria-label="Resumen">
        {stats.map((st, i) => (
          <article key={st.label} className={`stat stat--${st.tone}`} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="stat-value">{st.value}</span>
            <span className="stat-label">{st.label}</span>
          </article>
        ))}
      </section>

      <section className="quick" aria-label="Acciones rápidas">
        <Link className="quick-card" to="/documentos/nuevo?tipo=DEV_BLOG" onMouseEnter={() => play('hover')}>
          <b>Escribir en el blog</b><span>Nueva conversación del SNS</span>
        </Link>
        <Link className="quick-card" to={landingId ? `/documentos/${landingId}/editar` : '/documentos/nuevo?tipo=LANDING_PAGE'} onMouseEnter={() => play('hover')}>
          <b>Editar la landing</b><span>Textos, secciones y contacto</span>
        </Link>
        <Link className="quick-card" to="/proyectos/nuevo" onMouseEnter={() => play('hover')}>
          <b>Registrar proyecto</b><span>{data.featured_projects} destacados en la landing</span>
        </Link>
      </section>

      <section className="panel">
        <h2 className="panel-title">Cambios recientes</h2>
        {data.recent.length === 0 && <p className="muted">Todavía no hay documentos.</p>}
        <ul className="rows">
          {data.recent.map((d) => (
            <li key={d.document_id}>
              <Link className="row" to={`/documentos/${d.document_id}/editar`} onMouseEnter={() => play('hover')}>
                <span className="row-main">
                  <b>{d.title}</b>
                  <span className="muted">{TYPE_LABEL[d.content_type]} · {fmtDate(d.updated_at)}</span>
                </span>
                <StatusBadge status={d.status} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
