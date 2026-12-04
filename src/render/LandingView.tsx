// Vista previa de la landing con el mismo lenguaje visual que CXRLOSMP-LANDING.
import type { CanvasBlock, MetadataValues, Project } from '../api/types';
import { PROJECT_STATUS_LABEL } from '../api/types';

interface Props {
  meta: MetadataValues;
  blocks: CanvasBlock[];
  projects: Project[];
}

export function LandingView({ meta, blocks, projects }: Props) {
  const title = String(meta.hero_title ?? '');
  const words = title.split(' ');
  const cut = Math.ceil(words.length / 2);
  const ordered = [...blocks].sort((a, b) => a.order_index - b.order_index);
  const featured = projects.filter((p) => p.featured_on_landing);

  return (
    <div className="lp">
      <header className="lp-nav">
        <span className="lp-brand"><b>C</b> CXRLOSMP</span>
        <nav>
          <span className="is-active">Inicio</span><span>Sobre mí</span><span>Proyectos</span><span>Contacto</span>
        </nav>
      </header>
      <section className="lp-hero">
        <p className="lp-kicker">{String(meta.hero_kicker ?? '')}</p>
        <h1>
          <span>{words.slice(0, cut).join(' ')}</span>{' '}
          <span className="lp-grad">{words.slice(cut).join(' ')}</span>
        </h1>
        <p className="lp-sub">{String(meta.hero_subtitle ?? '')}</p>
        <div className="lp-ctas">
          <a className="lp-btn lp-btn--red" href="#proyectos">Ver mis proyectos</a>
          <a className="lp-btn lp-btn--blue" href={String(meta.cta_url ?? '#')}>Contáctame</a>
        </div>
      </section>
      {ordered.map((b, i) => <LandingBlock key={b.block_id ?? i} block={b} />)}
      <section className="lp-section" id="proyectos">
        <h2 className="lp-h2">Proyectos</h2>
        {featured.length === 0 && <p className="lp-muted">No hay proyectos destacados. Márcalos en Negocios y proyectos.</p>}
        <div className="lp-grid">
          {featured.map((p) => (
            <article key={p.project_id} className="lp-card">
              <span className="lp-chip">{p.kind === 'NEGOCIO' ? 'Negocio' : 'Proyecto'} · {PROJECT_STATUS_LABEL[p.status]}</span>
              <h3>{p.name}</h3>
              <p>{p.summary}</p>
              <ul>{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function LandingBlock({ block }: { block: CanvasBlock }) {
  const p = block.content_payload;
  switch (block.block_type) {
    case 'SECTION':
      return (
        <section className="lp-section">
          <h2 className="lp-h2">{p.title}</h2>
          <p className="lp-text">{p.body}</p>
          {p.cta_label && <a className="lp-btn lp-btn--red" href={p.cta_url || '#'}>{p.cta_label}</a>}
        </section>
      );
    case 'LIST':
      return (
        <section className="lp-section">
          {p.title && <h2 className="lp-h2">{p.title}</h2>}
          <ul className="lp-chips">{(p.items as string[]).map((it, i) => <li key={i}>{it}</li>)}</ul>
        </section>
      );
    case 'HEADING':
      return <h2 className="lp-h2 lp-section">{p.text}</h2>;
    case 'IMAGE':
      return (
        <figure className="lp-section lp-figure">
          <img src={p.src} alt={p.alt} />
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
      );
    case 'CODE':
      return <pre className="lp-section lp-code"><code>{p.code}</code></pre>;
    case 'QUOTE':
      return <blockquote className="lp-section lp-quote">{p.text}</blockquote>;
    default:
      return <p className="lp-section lp-text">{p.text}</p>;
  }
}
