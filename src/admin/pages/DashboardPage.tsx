import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { TYPE_LABEL } from '../../api/types';
import { play } from '../../shared/sound';
import { ErrorBox, fmtDate, Loading, PageHead, StatusBadge, useLoad } from '../ui';

export function DashboardPage() {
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

  return (
    <>
      <PageHead kicker="Bienvenido de vuelta" title="Panel" />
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
