// Blog personal: lista de conversaciones y cada entrada como chat del SNS de Persona 5 Royal.
// Lee /content/snapshot.json, que genera el pipeline estático (npm run sync) desde la API.
import { asset } from '../shared/base';
import { useEffect, useMemo, useState } from 'react';
import type { PublishedDocument, Snapshot } from '../api/types';
import { Avatar, P5Date, SnsLogo, SnsThread } from '../render/SnsThread';
import { play, soundState } from '../shared/sound';
import { trackView } from './track';

const TONES = ['#f2e852', '#ff6b9d', '#00b4ff'];

function useSnapshot() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    fetch(asset('content/snapshot.json'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
  }, []);
  return { data, error };
}

function useRoute() {
  const read = () => new URLSearchParams(location.search).get('entrada');
  const [slug, setSlug] = useState(read);
  useEffect(() => {
    const onPop = () => setSlug(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = (next: string | null) => {
    const url = next ? `?entrada=${encodeURIComponent(next)}` : location.pathname;
    history.pushState(null, '', url);
    setSlug(next);
    window.scrollTo({ top: 0 });
  };
  return { slug, go };
}

export function BlogApp() {
  const { data, error } = useSnapshot();
  const { slug, go } = useRoute();
  const [wipe, setWipe] = useState(0);
  const posts = useMemo(
    () => (data?.documents ?? []).filter((d) => d.content_type === 'DEV_BLOG'),
    [data],
  );
  const current = posts.find((p) => p.slug === slug) ?? null;

  const navigate = (next: string | null) => {
    play(next ? 'open' : 'back');
    setWipe((w) => w + 1);
    window.setTimeout(() => go(next), 260);
  };

  useEffect(() => {
    document.title = current ? `${current.title} · Bitácora CXRLOSMP` : 'CXRLOSMP · Bitácora';
  }, [current]);

  // Mide la portada o la entrada abierta, solo cuando ya se sabe que existe.
  const view = !data ? null : current ? current.slug : slug ? null : 'inicio';
  useEffect(() => (view ? trackView(view) : undefined), [view]);

  return (
    <div className="blog">
      <div className="blog-bg" aria-hidden="true" />
      {wipe > 0 && <div key={wipe} className="blog-wipe" aria-hidden="true" />}
      <TopBar />
      <main className="blog-main">
        <aside className="blog-side">
          <P5Date iso={current?.published_at ?? null} />
          <p className="blog-side-text">
            {current ? 'Pulsa la pantalla, Espacio o ○ para el siguiente mensaje.' : 'La bitácora de lo que construyo y despliego.'}
          </p>
        </aside>
        {error && <Empty text="No encontré las publicaciones. Ejecuta el pipeline: npm run sync." />}
        {!error && !data && <Empty text="Cargando conversaciones…" />}
        {data && !current && <ChatList posts={posts} onOpen={navigate} />}
        {data && current && <PostView post={current} posts={posts} onNavigate={navigate} />}
      </main>
      <footer className="blog-foot">
        <a href="https://cxrlosmp-landing.vercel.app" onMouseEnter={() => play('hover')}>← Ir a mi landing</a>
        <span>Carlos Martínez · CXRLOSMP</span>
      </footer>
    </div>
  );
}

function TopBar() {
  const [muted, setMuted] = useState(soundState.muted);
  useEffect(() => {
    const off = soundState.subscribe(setMuted);
    return () => void off();
  }, []);
  return (
    <header className="blog-top">
      <a className="blog-brand" href={asset('blog/')} onMouseEnter={() => play('hover')}>
        <span className="blog-brand-c">C</span> CXRLOSMP <em>bitácora</em>
      </a>
      <button type="button" className="blog-sound" onClick={() => soundState.toggle()} aria-pressed={!muted}>
        <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span> Sonido {muted ? 'off' : 'on'}
      </button>
    </header>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="sns-phone">
      <div className="sns-screen blog-empty"><p>{text}</p></div>
    </div>
  );
}

function ChatList({ posts, onOpen }: { posts: PublishedDocument[]; onOpen: (slug: string) => void }) {
  const tags = Array.from(new Set(posts.map((p) => String(p.metadata_values.canonical_tag ?? '')).filter(Boolean)));
  const [tag, setTag] = useState<string | null>(null);
  const shown = tag ? posts.filter((p) => p.metadata_values.canonical_tag === tag) : posts;

  return (
    <div className="sns-phone">
      <div className="sns-screen">
        <div className="sns-screen-head">
          <SnsLogo />
          <h1 className="blog-title">Conversaciones</h1>
        </div>
        {tags.length > 1 && (
          <div className="blog-tags" role="group" aria-label="Filtrar por tema">
            <button type="button" aria-pressed={!tag} onClick={() => { play('click'); setTag(null); }}>Todo</button>
            {tags.map((t) => (
              <button key={t} type="button" aria-pressed={tag === t} onClick={() => { play('click'); setTag(t); }}>#{t}</button>
            ))}
          </div>
        )}
        {shown.length === 0 && <p className="blog-none">Todavía no hay entradas publicadas.</p>}
        <ul className="chat-list">
          {shown.map((post, i) => (
            <li key={post.document_id} style={{ animationDelay: `${i * 70}ms` }}>
              <button
                type="button"
                className="chat-row"
                onMouseEnter={() => play('hover')}
                onFocus={() => play('hover')}
                onClick={() => onOpen(post.slug)}
              >
                <Avatar tone={TONES[i % TONES.length]} />
                <span className="chat-body">
                  <span className="chat-name">{post.title}</span>
                  <span className="chat-excerpt">{String(post.metadata_values.excerpt ?? '')}</span>
                  <span className="chat-meta">
                    <b>#{String(post.metadata_values.canonical_tag ?? 'notas')}</b>
                    {post.metadata_values.reading_time ? <> · {String(post.metadata_values.reading_time)} min</> : null}
                    {post.published_at && <> · {new Date(post.published_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</>}
                    {i === 0 && !tag && <i className="chat-new">NUEVO</i>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PostView({ post, posts, onNavigate }: { post: PublishedDocument; posts: PublishedDocument[]; onNavigate: (s: string | null) => void }) {
  const [mode, setMode] = useState<'play' | 'static'>('play');
  const [done, setDone] = useState(false);
  const index = posts.findIndex((p) => p.document_id === post.document_id);
  const newer = posts[index - 1];
  const older = posts[index + 1];

  useEffect(() => {
    setMode('play');
    setDone(false);
  }, [post.document_id]);

  return (
    <article className="sns-phone" aria-labelledby="post-title">
      <div className="sns-screen">
        <div className="sns-screen-head">
          <button type="button" className="blog-back" onClick={() => onNavigate(null)} onMouseEnter={() => play('hover')}>
            ◀ <span>Volver</span>
          </button>
          <SnsLogo small />
          <button
            type="button"
            className="blog-mode"
            onClick={() => { play('click'); setMode(mode === 'play' ? 'static' : 'play'); }}
          >
            {mode === 'play' ? 'Leer todo' : 'Modo chat'}
          </button>
        </div>
        <header className="post-head">
          <h1 id="post-title" className="post-title">{post.title}</h1>
          <p className="post-meta">
            #{String(post.metadata_values.canonical_tag ?? 'notas')} · {String(post.metadata_values.reading_time ?? 1)} min de lectura
          </p>
        </header>
        <SnsThread key={`${post.document_id}-${mode}`} blocks={post.canvas_blocks} mode={mode} onFinished={() => setDone(true)} />
        {(done || mode === 'static') && (
          <nav className="post-end" aria-label="Más conversaciones">
            <span className="post-end-label">Fin de la conversación</span>
            <div>
              {newer && <button type="button" onClick={() => onNavigate(newer.slug)}>← {newer.title}</button>}
              {older && <button type="button" onClick={() => onNavigate(older.slug)}>{older.title} →</button>}
            </div>
          </nav>
        )}
      </div>
    </article>
  );
}
