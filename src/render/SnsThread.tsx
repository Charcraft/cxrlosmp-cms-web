// Renderizador del blog estilo SNS de Persona 5 Royal.
// Lo usan el blog publicado y la vista previa del CMS, así lo que ves al editar es lo que se publica.
import { asset } from '../shared/base';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasBlock } from '../api/types';
import { play, prefersReducedMotion } from '../shared/sound';

export const AVATAR = asset('img/icono-chat.webp');
const AVATAR_TONES = ['#f2e852', '#ff6b9d', '#00b4ff'];

interface Props {
  blocks: CanvasBlock[];
  /** 'play': los mensajes llegan uno a uno con "escribiendo…" y sonido. 'static': todo visible. */
  mode: 'play' | 'static';
  author?: string;
  onFinished?: () => void;
}

const isReply = (b: CanvasBlock) => b.block_type === 'HEADING';

export function SnsThread({ blocks, mode, author = 'Carlos', onFinished }: Props) {
  const ordered = [...blocks].sort((a, b) => a.order_index - b.order_index);
  const [shown, setShown] = useState(mode === 'static' ? ordered.length : 0);
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const total = ordered.length;

  // En modo estático (vista previa) siempre se muestra todo, aunque cambien los bloques.
  useEffect(() => {
    if (mode === 'static') setShown(ordered.length);
  }, [mode, ordered.length]);

  const next = useCallback(() => {
    if (mode !== 'play' || typing || shown >= total) return;
    const block = ordered[shown];
    const words = JSON.stringify(block.content_payload).split(/\s+/).length;
    const delay = prefersReducedMotion() ? 0 : Math.min(260 + words * 18, 900);
    setTyping(true);
    if (delay) play('typing');
    timer.current = window.setTimeout(() => {
      setTyping(false);
      setShown((s) => s + 1);
      play(isReply(block) ? 'reply' : 'message');
    }, delay);
  }, [mode, typing, shown, total, ordered]);

  // El primer mensaje llega solo; los demás con clic, Espacio, Enter o flecha abajo.
  useEffect(() => {
    if (mode === 'play' && shown === 0 && total > 0) next();
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (mode !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select, button, a')) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, next]);

  useEffect(() => {
    if (mode === 'play' && shown > 0) {
      endRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'end' });
    }
    if (mode === 'play' && shown === total && total > 0) onFinished?.();
  }, [shown, typing, mode, total, onFinished]);

  const visible = ordered.slice(0, shown);
  const firstLeft = ordered.findIndex((b) => !isReply(b));
  const pending = mode === 'play' && shown < total;

  return (
    <div className={`sns-thread ${mode === 'play' ? 'is-play' : 'is-static'}`} onClick={mode === 'play' ? next : undefined}>
      {visible.map((block, i) => (
        <Fragment key={block.block_id ?? i}>
          {i > 0 && <span className={`sns-link ${i % 2 ? 'tilt-a' : 'tilt-b'}`} aria-hidden="true" />}
          <Message block={block} index={i} author={author} showName={i === firstLeft} animate={mode === 'play'} />
        </Fragment>
      ))}
      {typing && <TypingBubble reply={isReply(ordered[shown])} />}
      {pending && !typing && (
        <button type="button" className="sns-next" onClick={(e) => { e.stopPropagation(); next(); }}>
          <span className="sns-next-key" aria-hidden="true">○</span> Siguiente
          <span className="sns-next-count">{shown}/{total}</span>
        </button>
      )}
      <div ref={endRef} />
    </div>
  );
}

function TypingBubble({ reply }: { reply: boolean }) {
  return (
    <div className={`sns-msg ${reply ? 'is-reply' : ''} is-typing`} aria-live="polite">
      {!reply && <Avatar tone={AVATAR_TONES[0]} />}
      <div className="sns-bubble sns-bubble--dots">
        <div className="sns-bubble-in">
          <span className="sr-only">Escribiendo…</span>
          <i /><i /><i />
        </div>
      </div>
    </div>
  );
}

export function Avatar({ tone, size = 'md' }: { tone: string; size?: 'md' | 'lg' }) {
  return (
    <div className={`sns-avatar sns-avatar--${size}`} style={{ ['--tone' as string]: tone }} aria-hidden="true">
      <img src={AVATAR} alt="" />
    </div>
  );
}

function Message({ block, index, author, showName, animate }: { block: CanvasBlock; index: number; author: string; showName: boolean; animate: boolean }) {
  const reply = isReply(block);
  const cls = `sns-msg ${reply ? 'is-reply' : ''} ${animate ? 'pop' : ''} type-${block.block_type.toLowerCase()}`;
  return (
    <div className={cls}>
      {!reply && <Avatar tone={AVATAR_TONES[index % AVATAR_TONES.length]} />}
      <div className="sns-bubble">
        <div className="sns-bubble-in">
          {showName && <span className="sns-name">{author}</span>}
          <BlockBody block={block} />
        </div>
      </div>
    </div>
  );
}

function BlockBody({ block }: { block: CanvasBlock }) {
  const p = block.content_payload;
  switch (block.block_type) {
    case 'HEADING':
      return <h2 className="sns-heading">{p.text}</h2>;
    case 'PARAGRAPH':
      return <p>{p.text}</p>;
    case 'QUOTE':
      return (
        <blockquote>
          <span className="sns-bang" aria-hidden="true">!</span>
          {p.text}
        </blockquote>
      );
    case 'CODE':
      return (
        <figure className="sns-code">
          <figcaption>{p.language}</figcaption>
          <pre><code>{p.code}</code></pre>
        </figure>
      );
    case 'IMAGE':
      return (
        <figure className="sns-image">
          <img src={p.src} alt={p.alt} loading="lazy" />
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
      );
    case 'LIST':
      return (
        <>
          {p.title && <strong className="sns-list-title">{p.title}</strong>}
          <ul className="sns-list">
            {(p.items as string[]).map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </>
      );
    case 'SECTION':
      return (
        <>
          <strong className="sns-list-title">{p.title}</strong>
          <p>{p.body}</p>
        </>
      );
    default:
      return null;
  }
}

/** Fecha estilo calendario de Persona: 12/03 · JUE */
export function P5Date({ iso }: { iso: string | null | undefined }) {
  const d = iso ? new Date(iso) : new Date();
  const days = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
  const mm = String(d.getMonth() + 1);
  const dd = String(d.getDate()).padStart(2, '0');
  return (
    <time className="p5-date" dateTime={d.toISOString()}>
      <span className="p5-date-md">{mm}<em>/</em>{dd}</span>
      <span className="p5-date-day">{days[d.getDay()]}</span>
    </time>
  );
}

export function SnsLogo({ small = false }: { small?: boolean }) {
  return (
    <span className={`sns-logo ${small ? 'is-small' : ''}`} aria-label="SNS">
      <b>S</b><b>N</b><b>S</b>
    </span>
  );
}
