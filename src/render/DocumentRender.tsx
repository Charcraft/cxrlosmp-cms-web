// Elige el renderizador según el tipo de documento. Lo usan el editor y la vista previa completa.
import type { CanvasBlock, ContentType, MetadataValues, Project } from '../api/types';
import { LandingView } from './LandingView';
import { P5Date, SnsLogo, SnsThread } from './SnsThread';

export interface RenderInput {
  title: string;
  content_type: ContentType;
  metadata_values: MetadataValues;
  canvas_blocks: CanvasBlock[];
  published_at?: string | null;
}

export function DocumentRender({ doc, projects = [] }: { doc: RenderInput; projects?: Project[] }) {
  if (doc.content_type === 'DEV_BLOG') {
    return (
      <div className="render-blog">
        <div className="render-blog-date"><P5Date iso={doc.published_at ?? null} /></div>
        <div className="sns-phone">
          <div className="sns-screen">
            <div className="sns-screen-head">
              <span className="blog-back-fake">◀ Volver</span>
              <SnsLogo small />
            </div>
            <header className="post-head">
              <h1 className="post-title">{doc.title || 'Sin título'}</h1>
              <p className="post-meta">
                #{String(doc.metadata_values.canonical_tag || 'etiqueta')} · {String(doc.metadata_values.reading_time || '?')} min de lectura
              </p>
            </header>
            <SnsThread blocks={doc.canvas_blocks} mode="static" />
          </div>
        </div>
      </div>
    );
  }
  if (doc.content_type === 'LANDING_PAGE') {
    return <LandingView meta={doc.metadata_values} blocks={doc.canvas_blocks} projects={projects} />;
  }
  return (
    <LandingView
      meta={{
        hero_kicker: 'Currículum digital',
        hero_title: doc.title,
        hero_subtitle: String(doc.metadata_values.role ?? ''),
        cta_url: String(doc.metadata_values.cv_pdf_url ?? '#'),
      }}
      blocks={doc.canvas_blocks}
      projects={projects}
    />
  );
}
