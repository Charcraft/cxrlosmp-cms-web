// Vista previa completa: el documento tal como se verá publicado, sin la consola alrededor.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { TYPE_LABEL } from '../../api/types';
import { DocumentRender } from '../../render/DocumentRender';
import { SnsThread } from '../../render/SnsThread';
import { play } from '../../shared/sound';
import { ErrorBox, Loading, StatusBadge, useLoad } from '../ui';

export function DocumentPreviewPage() {
  const { id = '' } = useParams();
  const [replay, setReplay] = useState(0);
  const { data, error, loading, reload } = useLoad(async () => {
    const [doc, projects] = await Promise.all([api.document(id), api.projects()]);
    return { doc, projects };
  }, [id]);

  if (loading) return <div className="preview-page"><Loading /></div>;
  if (error || !data) return <div className="preview-page"><ErrorBox message={error ?? 'No encontrado'} onRetry={reload} /></div>;
  const { doc, projects } = data;
  const blog = doc.content_type === 'DEV_BLOG';

  return (
    <div className={`preview-page ${blog ? 'is-blog' : ''}`}>
      <header className="preview-top">
        <Link className="btn btn--ghost" to={`/documentos/${doc.document_id}/editar`} onClick={() => play('back')}>← Volver al editor</Link>
        <span className="preview-top-info">
          Vista previa · {TYPE_LABEL[doc.content_type]} · <StatusBadge status={doc.status} />
        </span>
        {blog && (
          <button type="button" className="btn btn--gold" onClick={() => { play('open'); setReplay((n) => n + 1); }}>
            ▶ Reproducir como chat
          </button>
        )}
      </header>
      {blog && replay > 0 ? (
        <div className="render-blog">
          <div className="sns-phone">
            <div className="sns-screen">
              <header className="post-head"><h1 className="post-title">{doc.title}</h1></header>
              <SnsThread key={replay} blocks={doc.canvas_blocks} mode="play" />
            </div>
          </div>
        </div>
      ) : (
        <DocumentRender doc={doc} projects={projects.filter((p) => p.featured_on_landing)} />
      )}
    </div>
  );
}
