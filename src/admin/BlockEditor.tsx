// Edición de un bloque del lienzo. Cada tipo muestra solo los campos que necesita.
import type { BlockType } from '../api/types';
import { play } from '../shared/sound';
import type { EditorBlock } from './viewmodels/useDocumentEditor';

export const BLOCK_LABEL: Record<BlockType, string> = {
  HEADING: 'Tema',
  PARAGRAPH: 'Mensaje',
  QUOTE: 'Destacado',
  CODE: 'Código',
  IMAGE: 'Imagen',
  LIST: 'Lista',
  SECTION: 'Sección',
};

export const BLOCK_HELP: Record<BlockType, string> = {
  HEADING: 'Burbuja blanca a la derecha. Úsala para abrir un tema.',
  PARAGRAPH: 'Burbuja negra con tu avatar.',
  QUOTE: 'Burbuja dorada para una idea importante.',
  CODE: 'Fragmento de código con su lenguaje.',
  IMAGE: 'Imagen con texto alternativo obligatorio.',
  LIST: 'Varios puntos, uno por línea.',
  SECTION: 'Bloque de landing: título, texto y botón.',
};

interface Props {
  block: EditorBlock;
  index: number;
  total: number;
  readOnly: boolean;
  onChange: (payload: Record<string, unknown>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}

export function BlockEditor({ block, index, total, readOnly, onChange, onMove, onRemove }: Props) {
  const p = block.content_payload;
  const t = block.block_type;
  const text = (key: string, label: string, rows = 3, placeholder = '') => (
    <label className="bfield">
      <span>{label}</span>
      <textarea rows={rows} value={p[key] ?? ''} placeholder={placeholder} disabled={readOnly} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );
  const line = (key: string, label: string, placeholder = '', type = 'text') => (
    <label className="bfield">
      <span>{label}</span>
      <input type={type} value={p[key] ?? ''} placeholder={placeholder} disabled={readOnly} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );

  return (
    <article className={`block block--${t.toLowerCase()}`}>
      <header className="block-head">
        <span className="block-num">{index + 1}</span>
        <b>{BLOCK_LABEL[t]}</b>
        <span className="block-help">{BLOCK_HELP[t]}</span>
        {!readOnly && (
          <span className="block-tools">
            <button type="button" aria-label="Subir bloque" disabled={index === 0} onClick={() => { play('click'); onMove(-1); }}>↑</button>
            <button type="button" aria-label="Bajar bloque" disabled={index === total - 1} onClick={() => { play('click'); onMove(1); }}>↓</button>
            <button type="button" aria-label="Quitar bloque" className="is-danger" onClick={() => { play('back'); onRemove(); }}>✕</button>
          </span>
        )}
      </header>
      {t === 'HEADING' && line('text', 'Texto del tema', 'Ej. Lo que aprendí')}
      {t === 'PARAGRAPH' && text('text', 'Mensaje', 4, 'Escribe como si se lo contaras a un amigo.')}
      {t === 'QUOTE' && text('text', 'Idea destacada', 2)}
      {t === 'CODE' && (
        <>
          {line('language', 'Lenguaje', 'ts, py, kotlin, http…')}
          <label className="bfield">
            <span>Código</span>
            <textarea className="mono" rows={6} value={p.code ?? ''} disabled={readOnly} onChange={(e) => onChange({ code: e.target.value })} spellCheck={false} />
          </label>
        </>
      )}
      {t === 'IMAGE' && (
        <>
          {line('src', 'URL de la imagen', 'https://…', 'url')}
          {line('alt', 'Texto alternativo (qué se ve)', 'Ej. Captura del panel con 3 tarjetas')}
          {line('caption', 'Pie de foto (opcional)')}
        </>
      )}
      {t === 'LIST' && (
        <>
          {line('title', 'Título (opcional)')}
          <label className="bfield">
            <span>Puntos (uno por línea)</span>
            <textarea
              rows={4}
              value={(p.items as string[] | undefined)?.join('\n') ?? ''}
              disabled={readOnly}
              onChange={(e) => onChange({ items: e.target.value.split('\n') })}
            />
          </label>
        </>
      )}
      {t === 'SECTION' && (
        <>
          {line('title', 'Título de la sección')}
          {text('body', 'Texto', 3)}
          <div className="bfield-row">
            {line('cta_label', 'Texto del botón (opcional)')}
            {line('cta_url', 'Enlace del botón', '#contacto')}
          </div>
        </>
      )}
    </article>
  );
}
