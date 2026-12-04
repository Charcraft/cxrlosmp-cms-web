import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { ContentType, DocStatus } from '../../api/types';
import { STATUS_LABEL, TYPE_LABEL } from '../../api/types';
import { play } from '../../shared/sound';
import { Button, ErrorBox, fmtDate, Loading, PageHead, StatusBadge, useLoad } from '../ui';

const TABS: { value: ContentType | ''; label: string }[] = [
  { value: '', label: 'Todo' },
  { value: 'DEV_BLOG', label: 'Blog' },
  { value: 'LANDING_PAGE', label: 'Landing' },
  { value: 'LANDING_CV', label: 'Currículum' },
];

export function DocumentsPage() {
  const navigate = useNavigate();
  const [type, setType] = useState<ContentType | ''>('');
  const [status, setStatus] = useState<DocStatus | ''>('');
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useLoad(
    () => api.documents(Object.fromEntries(Object.entries({ content_type: type, status }).filter(([, v]) => v))),
    [type, status],
  );
  const shown = useMemo(
    () => (data ?? []).filter((d) => d.title.toLowerCase().includes(q.trim().toLowerCase())),
    [data, q],
  );

  return (
    <>
      <PageHead kicker="Blog, landing y currículum" title="Contenido">
        <Button variant="primary" onClick={() => navigate(`/documentos/nuevo?tipo=${type || 'DEV_BLOG'}`)}>+ Nuevo documento</Button>
      </PageHead>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Tipo">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={type === t.value}
              className="tab"
              onMouseEnter={() => play('hover')}
              onClick={() => { play('click'); setType(t.value); }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as DocStatus | '')} aria-label="Estado">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="search" placeholder="Buscar por título" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
      </div>

      {loading && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && (
        <section className="panel">
          {shown.length === 0 && <p className="muted">No hay documentos con esos filtros.</p>}
          <ul className="rows">
            {shown.map((d) => (
              <li key={d.document_id} className="row">
                <Link className="row-main" to={`/documentos/${d.document_id}/editar`} onMouseEnter={() => play('hover')}>
                  <b>{d.title}</b>
                  <span className="muted">{TYPE_LABEL[d.content_type]} · /{d.slug} · {fmtDate(d.updated_at)}</span>
                </Link>
                <StatusBadge status={d.status} />
                <Link className="row-link" to={`/documentos/${d.document_id}/vista-previa`} onMouseEnter={() => play('hover')}>
                  Vista previa
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
