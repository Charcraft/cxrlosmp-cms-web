import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { ProjectKind } from '../../api/types';
import { PROJECT_STATUS_LABEL } from '../../api/types';
import { play } from '../../shared/sound';
import { Button, ErrorBox, Loading, PageHead, useLoad } from '../ui';

const FILTERS: { value: ProjectKind | ''; label: string }[] = [
  { value: '', label: 'Todo' },
  { value: 'NEGOCIO', label: 'Negocios' },
  { value: 'PROYECTO', label: 'Proyectos' },
];

export function ProjectsPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState<ProjectKind | ''>('');
  const { data, error, loading, reload } = useLoad(() => api.projects());
  const list = (data ?? []).filter((p) => !kind || p.kind === kind);

  return (
    <>
      <PageHead kicker="Lo que construyes y despliegas" title="Negocios y proyectos">
        <Button variant="primary" onClick={() => navigate('/proyectos/nuevo')}>+ Nuevo</Button>
      </PageHead>
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Tipo">
          {FILTERS.map((f) => (
            <button key={f.value} role="tab" className="tab" aria-selected={kind === f.value}
              onMouseEnter={() => play('hover')} onClick={() => { play('click'); setKind(f.value); }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {loading && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && (
        <section className="cards">
          {list.length === 0 && <p className="muted">Nada por aquí todavía.</p>}
          {list.map((p, i) => (
            <Link key={p.project_id} to={`/proyectos/${p.project_id}`} className="pcard" style={{ animationDelay: `${i * 40}ms` }} onMouseEnter={() => play('hover')}>
              <span className="pcard-top">
                <span className={`kind kind--${p.kind.toLowerCase()}`}>{p.kind === 'NEGOCIO' ? 'Negocio' : 'Proyecto'}</span>
                <span className={`pstatus pstatus--${p.status.toLowerCase()}`}>{PROJECT_STATUS_LABEL[p.status]}</span>
              </span>
              <b className="pcard-name">{p.name}</b>
              <span className="pcard-sum">{p.summary}</span>
              <span className="pcard-stack">{p.stack.slice(0, 4).join(' · ')}</span>
              {p.featured_on_landing && <span className="pcard-star">★ En la landing</span>}
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
