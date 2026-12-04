// Vista de creación y edición de documentos. A la izquierda el formulario; a la derecha
// la vista previa con el mismo renderizador que usa el sitio publicado.
import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { BlockType, ContentType } from '../../api/types';
import { TYPE_LABEL } from '../../api/types';
import { DocumentRender } from '../../render/DocumentRender';
import { play } from '../../shared/sound';
import { BLOCK_LABEL, BlockEditor } from '../BlockEditor';
import { Button, Confirm, ErrorBox, Field, fmtDate, Loading, PageHead, StatusBadge, useToast } from '../ui';
import { useDocumentEditor } from '../viewmodels/useDocumentEditor';

const META_LABEL: Record<string, { label: string; hint?: string }> = {
  excerpt: { label: 'Resumen', hint: 'Se ve en la lista de conversaciones del blog.' },
  reading_time: { label: 'Minutos de lectura' },
  canonical_tag: { label: 'Etiqueta principal', hint: 'Una palabra, ej. android, api, diseño.' },
  hero_kicker: { label: 'Frase superior' },
  hero_title: { label: 'Título principal' },
  hero_subtitle: { label: 'Subtítulo' },
  cta_url: { label: 'Enlace de contacto' },
  seo_description: { label: 'Descripción para buscadores', hint: 'Entre 120 y 160 caracteres.' },
  role: { label: 'Puesto o rol' },
  cv_pdf_url: { label: 'Enlace al PDF del CV' },
};

const BLOCKS_BY_TYPE: Record<ContentType, BlockType[]> = {
  DEV_BLOG: ['PARAGRAPH', 'HEADING', 'QUOTE', 'CODE', 'IMAGE', 'LIST'],
  LANDING_PAGE: ['SECTION', 'LIST', 'HEADING', 'PARAGRAPH', 'IMAGE', 'QUOTE'],
  LANDING_CV: ['SECTION', 'LIST', 'HEADING', 'PARAGRAPH'],
};

export function DocumentEditorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const initialType = (params.get('tipo') as ContentType) || 'DEV_BLOG';
  const vm = useDocumentEditor(id, initialType);
  const [pane, setPane] = useState<'editar' | 'vista'>('editar');
  const [confirm, setConfirm] = useState<null | 'publish' | 'archive' | 'delete'>(null);

  // Aviso si sales con cambios sin guardar.
  const allowNav = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !allowNav.current && vm.dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (vm.canSave && !vm.readOnly && !vm.busy) save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (vm.loading) return <Loading />;
  if (vm.error) return <ErrorBox message={vm.error} onRetry={vm.reload} />;

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast('ok', ok);
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  async function save() {
    try {
      const r = await vm.save();
      toast('ok', vm.status === 'PUBLICADO' ? 'Cambios publicados.' : 'Borrador guardado.');
      if (!id) {
        allowNav.current = true;
        navigate(`/documentos/${r.id}/editar`, { replace: true });
      }
    } catch (e) {
      toast('error', (e as Error).message);
    }
  }

  const findings = vm.doc?.latest_review?.findings ?? [];
  const isNew = !id;
  const st = vm.status;

  return (
    <>
      <PageHead kicker={isNew ? `Nuevo · ${TYPE_LABEL[vm.contentType]}` : TYPE_LABEL[vm.contentType]} title={vm.title || 'Sin título'}>
        {!isNew && <StatusBadge status={st} />}
        {!isNew && (
          <Link className="btn btn--ghost" to={`/documentos/${id}/vista-previa`} onMouseEnter={() => play('hover')}>
            Vista previa completa
          </Link>
        )}
      </PageHead>

      {/* barra del ciclo editorial */}
      <div className="lifecycle">
        <ol className="steps" aria-label="Ciclo editorial">
          {(['BORRADOR', 'EN_REVISION', 'PUBLICADO', 'ARCHIVADO'] as const).map((s) => (
            <li key={s} className={s === st ? 'is-current' : ''}>{{ BORRADOR: 'Borrador', EN_REVISION: 'Revisión', PUBLICADO: 'Publicado', ARCHIVADO: 'Archivado' }[s]}</li>
          ))}
        </ol>
        <div className="lifecycle-actions">
          {vm.dirty && <span className="unsaved">● Sin guardar</span>}
          {!vm.readOnly && (
            <Button variant={st === 'PUBLICADO' ? 'primary' : 'ghost'} disabled={!vm.canSave || vm.busy} onClick={save} title="Ctrl + S">
              {isNew ? 'Crear borrador' : st === 'PUBLICADO' ? 'Guardar y publicar cambios' : 'Guardar'}
            </Button>
          )}
          {st === 'BORRADOR' && !isNew && (
            <Button disabled={vm.busy || vm.dirty} title={vm.dirty ? 'Guarda primero' : ''} onClick={() => act(vm.submitReview, 'Revisión lista.')}>
              Enviar a revisión
            </Button>
          )}
          {(st === 'BORRADOR' || st === 'EN_REVISION') && !isNew && (
            <Button
              variant="primary"
              disabled={vm.busy || vm.dirty || !vm.canPublish}
              title={vm.dirty ? 'Guarda primero' : !vm.canPublish ? 'Completa los campos marcados' : ''}
              onClick={() => (findings.length ? setConfirm('publish') : act(() => vm.publish(false), '¡Publicado! El pipeline recompilará el sitio.'))}
            >
              Publicar
            </Button>
          )}
          {st === 'PUBLICADO' && <Button onClick={() => setConfirm('archive')} disabled={vm.busy}>Archivar</Button>}
          {st === 'BORRADOR' && !isNew && <Button variant="danger" onClick={() => setConfirm('delete')} disabled={vm.busy}>Eliminar</Button>}
        </div>
      </div>

      {vm.readOnly && (
        <p className="notice">
          {st === 'ARCHIVADO'
            ? 'Este documento está archivado: ya no se puede editar.'
            : 'Esta publicación es de solo lectura porque su plantilla no permite editar lo publicado. Puedes archivarla.'}
        </p>
      )}

      {findings.length > 0 && st !== 'PUBLICADO' && st !== 'ARCHIVADO' && (
        <section className="review" aria-label="Observaciones de la revisión">
          <h2>Revisión: {findings.length} observación{findings.length > 1 ? 'es' : ''}</h2>
          <ul>
            {findings.map((f, i) => (
              <li key={i} className={f.severity === 'ERROR' ? 'is-error' : ''}>
                <b>Bloque {f.line}</b> {f.issue}
              </li>
            ))}
          </ul>
          <p className="muted">Si editas y guardas, el documento regresa a borrador. También puedes publicar así.</p>
        </section>
      )}

      {vm.metrics && (
        <section className="metrics" aria-label="Métricas">
          {[
            ['Vistas', vm.metrics.views_total],
            ['Visitantes', vm.metrics.unique_visitors],
            ['Lectura media', `${Math.round(vm.metrics.avg_dwell_time_sec / 60)} min`],
            ['Rebote', `${(vm.metrics.bounce_rate_bp / 100).toFixed(1)}%`],
            ['Conversión', `${(vm.metrics.conversion_rate_bp / 100).toFixed(1)}%`],
            ['Etapa', vm.metrics.post_lifecycle_stage],
          ].map(([k, v]) => (
            <div key={k as string}><span>{k}</span><b>{v}</b></div>
          ))}
        </section>
      )}

      <div className="pane-switch" role="tablist" aria-label="Panel">
        <button role="tab" aria-selected={pane === 'editar'} onClick={() => { play('click'); setPane('editar'); }}>Editar</button>
        <button role="tab" aria-selected={pane === 'vista'} onClick={() => { play('click'); setPane('vista'); }}>Vista previa</button>
      </div>

      <div className={`editor show-${pane}`}>
        <form className="editor-form" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="card" disabled={vm.readOnly}>
            <legend>Datos</legend>
            {isNew && (
              <Field label="Tipo">
                <select value={vm.contentType} onChange={(e) => vm.changeType(e.target.value as ContentType)}>
                  {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
            )}
            <Field label="Título" error={vm.problems.title}>
              <input value={vm.title} onChange={(e) => vm.changeTitle(e.target.value)} placeholder="Ej. Cómo hice mi CMS" />
            </Field>
            <Field label="Dirección (slug)" hint={`/${vm.slug || '…'}`} error={vm.problems.slug}>
              <input value={vm.slug} onChange={(e) => vm.changeSlug(e.target.value)} />
            </Field>
            {st !== 'PUBLICADO' && (
              <Field label="Plantilla" error={vm.problems.template}>
                <select value={vm.templateId} onChange={(e) => vm.changeTemplate(e.target.value)}>
                  <option value="">Elige…</option>
                  {vm.templates.filter((t) => t.target_type === vm.contentType).map((t) => (
                    <option key={t.template_id} value={t.template_id}>{t.name}{t.is_default ? ' (predeterminada)' : ''}</option>
                  ))}
                </select>
              </Field>
            )}
          </fieldset>

          {vm.contract.length > 0 && (
            <fieldset className="card" disabled={vm.readOnly}>
              <legend>Metadatos</legend>
              {vm.contract.map((rule) => {
                const info = META_LABEL[rule.field_key] ?? { label: rule.field_key };
                const value = vm.meta[rule.field_key];
                const err = vm.problems[`meta.${rule.field_key}`];
                const label = `${info.label}${rule.is_required ? ' *' : ''}`;
                if (rule.expected_type === 'BOOLEAN') {
                  return (
                    <label key={rule.field_key} className="check">
                      <input type="checkbox" checked={Boolean(value)} onChange={(e) => vm.changeMeta(rule.field_key, e.target.checked)} /> {label}
                    </label>
                  );
                }
                return (
                  <Field key={rule.field_key} label={label} hint={info.hint} error={err}>
                    {rule.field_key === 'excerpt' || rule.field_key === 'seo_description' || rule.field_key === 'hero_subtitle' ? (
                      <textarea rows={2} value={String(value ?? '')} onChange={(e) => vm.changeMeta(rule.field_key, e.target.value)} />
                    ) : (
                      <input
                        type={rule.expected_type === 'INT' ? 'number' : rule.expected_type === 'URL' ? 'url' : 'text'}
                        min={rule.expected_type === 'INT' ? 1 : undefined}
                        value={String(value ?? '')}
                        onChange={(e) => vm.changeMeta(rule.field_key, e.target.value)}
                      />
                    )}
                  </Field>
                );
              })}
            </fieldset>
          )}

          <fieldset className="card" disabled={vm.readOnly}>
            <legend>Lienzo · {vm.blocks.length} bloque{vm.blocks.length === 1 ? '' : 's'}</legend>
            {vm.problems.blocks && <p className="field-error">{vm.problems.blocks}</p>}
            <div className="blocks">
              {vm.blocks.map((b, i) => (
                <BlockEditor
                  key={b.key}
                  block={b}
                  index={i}
                  total={vm.blocks.length}
                  readOnly={vm.readOnly}
                  onChange={(payload) => vm.updateBlock(b.key, payload)}
                  onMove={(dir) => vm.moveBlock(b.key, dir)}
                  onRemove={() => vm.removeBlock(b.key)}
                />
              ))}
            </div>
            {!vm.readOnly && (
              <div className="add-blocks" aria-label="Agregar bloque">
                <span>Agregar:</span>
                {BLOCKS_BY_TYPE[vm.contentType].map((t) => (
                  <button key={t} type="button" onMouseEnter={() => play('hover')} onClick={() => { play('click'); vm.addBlock(t); }}>
                    + {BLOCK_LABEL[t]}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
          {vm.doc && <p className="muted small">Actualizado {fmtDate(vm.doc.updated_at)}{vm.doc.published_at && ` · Publicado ${fmtDate(vm.doc.published_at)}`}</p>}
        </form>

        <aside className="editor-preview" aria-label="Vista previa">
          <div className="preview-bar">
            <span>Vista previa · {TYPE_LABEL[vm.contentType]}</span>
            <span className={`sync sync--${vm.sync.state}`}>
              {vm.sync.state === 'sincronizado' ? `En vivo · ${new Date(vm.sync.at!).toLocaleTimeString('es-MX')}` :
                vm.sync.state === 'conectando' ? 'Conectando…' : vm.sync.state === 'sin-conexion' ? 'Sin conexión, reintentando' : 'Vista local'}
            </span>
          </div>
          <div className="preview-frame">
            <DocumentRender doc={vm.preview} projects={vm.projects} />
          </div>
        </aside>
      </div>

      <Confirm
        open={confirm === 'publish'}
        title="¿Publicar con observaciones?"
        text={`La revisión encontró ${findings.length} observaciones. Puedes publicar de todos modos o corregirlas primero.`}
        confirmLabel="Publicar de todos modos"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); act(() => vm.publish(true), '¡Publicado!'); }}
      />
      <Confirm
        open={confirm === 'archive'}
        title="¿Archivar esta publicación?"
        text="Se quitará del sitio y quedará como solo lectura para siempre."
        confirmLabel="Archivar"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); act(vm.archive, 'Archivado.'); }}
      />
      <Confirm
        open={confirm === 'delete'}
        title="¿Eliminar este borrador?"
        text="Se borra definitivamente. Las publicaciones no se eliminan: se archivan."
        confirmLabel="Eliminar"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          setConfirm(null);
          try {
            await vm.remove();
            toast('ok', 'Borrador eliminado.');
            allowNav.current = true;
            navigate('/documentos');
          } catch (e) {
            toast('error', (e as Error).message);
          }
        }}
      />
      <Confirm
        open={blocker.state === 'blocked'}
        title="Tienes cambios sin guardar"
        text="Si sales ahora, se pierden."
        confirmLabel="Salir sin guardar"
        danger
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </>
  );
}
