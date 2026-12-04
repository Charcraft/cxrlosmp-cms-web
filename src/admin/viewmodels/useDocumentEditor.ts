// ViewModel del editor: estado del formulario, validación del contrato, acciones del ciclo
// editorial y canal de vista previa en tiempo real. La vista solo dibuja lo que expone este hook.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type DocumentInput } from '../../api/client';
import type {
  BlockType, CanvasBlock, ContentType, ContractField, DocumentFull, Metrics, Project, Template,
} from '../../api/types';

export const BLOCK_DEFAULTS: Record<BlockType, Record<string, unknown>> = {
  HEADING: { text: '', level: 2 },
  PARAGRAPH: { text: '' },
  QUOTE: { text: '' },
  CODE: { language: 'ts', code: '' },
  IMAGE: { src: '', alt: '', caption: '' },
  LIST: { title: '', items: [''] },
  SECTION: { title: '', body: '', cta_label: '', cta_url: '' },
};

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

let tempId = 0;
const localKey = () => `nuevo-${++tempId}`;

export interface EditorBlock extends CanvasBlock {
  key: string;
}

type Sync = { state: 'local' | 'conectando' | 'sincronizado' | 'sin-conexion'; at?: string };

export function useDocumentEditor(id: string | undefined, initialType: ContentType) {
  const [doc, setDoc] = useState<DocumentFull | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [contentType, setContentType] = useState<ContentType>(initialType);
  const [templateId, setTemplateId] = useState('');
  const [meta, setMeta] = useState<Record<string, string | number | boolean>>({});
  const [blocks, setBlocks] = useState<EditorBlock[]>([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [sync, setSync] = useState<Sync>({ state: 'local' });

  // ---------- carga ----------
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tpls, prj] = await Promise.all([api.templates(), api.projects()]);
      setTemplates(tpls);
      setProjects(prj);
      if (id) {
        const d = await api.document(id);
        setDoc(d);
        setTitle(d.title);
        setSlug(d.slug);
        setSlugTouched(true);
        setContentType(d.content_type);
        setTemplateId(d.template_id);
        setMeta(d.metadata_values ?? {});
        setBlocks(d.canvas_blocks.map((b) => ({ ...b, key: b.block_id ?? localKey() })));
        if (d.status === 'PUBLICADO' || d.status === 'ARCHIVADO') api.metrics(d.document_id).then(setMetrics).catch(() => setMetrics(null));
      } else {
        const tpl = tpls.find((t) => t.target_type === initialType && t.is_default) ?? tpls.find((t) => t.target_type === initialType);
        setTemplateId(tpl?.template_id ?? '');
        setBlocks([{ key: localKey(), block_type: 'PARAGRAPH', order_index: 1, content_payload: { text: '' } }]);
      }
      setDirty(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id, initialType]);

  useEffect(() => {
    load();
  }, [load]);

  const template = templates.find((t) => t.template_id === templateId);
  // El tiempo de lectura lo calcula la API con las palabras del texto: no se captura a mano.
  const contract: ContractField[] = useMemo(
    () => ((doc?.status === 'PUBLICADO' ? doc.frozen_template?.metadata_contract : null) ?? template?.metadata_contract ?? [])
      .filter((r) => r.field_key !== 'reading_time'),
    [doc, template],
  );
  const status = doc?.status ?? 'BORRADOR';
  const readOnly = status === 'ARCHIVADO' || (status === 'PUBLICADO' && !doc?.frozen_template?.allow_published_edit);

  // ---------- edición ----------
  const touch = () => setDirty(true);
  const changeTitle = (v: string) => {
    setTitle(v);
    if (!slugTouched) setSlug(slugify(v));
    touch();
  };
  const changeSlug = (v: string) => {
    setSlug(slugify(v));
    setSlugTouched(true);
    touch();
  };
  const changeMeta = (key: string, value: string | number | boolean) => {
    setMeta((m) => ({ ...m, [key]: value }));
    touch();
  };
  const changeType = (t: ContentType) => {
    setContentType(t);
    const tpl = templates.find((x) => x.target_type === t && x.is_default) ?? templates.find((x) => x.target_type === t);
    setTemplateId(tpl?.template_id ?? '');
    touch();
  };
  const changeTemplate = (v: string) => {
    setTemplateId(v);
    touch();
  };
  const renumber = (list: EditorBlock[]) => list.map((b, i) => ({ ...b, order_index: i + 1 }));
  const addBlock = (type: BlockType, at?: number) => {
    setBlocks((list) => {
      const next = [...list];
      const block: EditorBlock = { key: localKey(), block_type: type, order_index: 0, content_payload: structuredClone(BLOCK_DEFAULTS[type]) };
      next.splice(at ?? next.length, 0, block);
      return renumber(next);
    });
    touch();
  };
  const updateBlock = (key: string, payload: Record<string, unknown>) => {
    setBlocks((list) => list.map((b) => (b.key === key ? { ...b, content_payload: { ...b.content_payload, ...payload } } : b)));
    touch();
  };
  const moveBlock = (key: string, dir: -1 | 1) => {
    setBlocks((list) => {
      const i = list.findIndex((b) => b.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return renumber(next);
    });
    touch();
  };
  const removeBlock = (key: string) => {
    setBlocks((list) => renumber(list.filter((b) => b.key !== key)));
    touch();
  };

  // ---------- validación local (misma regla que la API) ----------
  const problems = useMemo(() => {
    const out: Record<string, string> = {};
    if (title.trim().length < 5) out.title = 'Mínimo 5 caracteres.';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) out.slug = 'Solo minúsculas, números y guiones.';
    if (!templateId) out.template = 'Elige una plantilla.';
    if (blocks.length === 0) out.blocks = 'Agrega al menos un bloque.';
    for (const rule of contract) {
      const v = meta[rule.field_key];
      const empty = v === undefined || v === null || (typeof v === 'string' && !v.trim());
      if (empty) {
        if (rule.is_required) out[`meta.${rule.field_key}`] = 'Obligatorio para publicar.';
      } else if (rule.expected_type === 'URL' && !/^https?:\/\//.test(String(v))) {
        out[`meta.${rule.field_key}`] = 'Debe empezar con http:// o https://';
      }
    }
    return out;
  }, [title, slug, templateId, blocks, contract, meta]);

  const canSave = !problems.title && !problems.slug && !problems.template && !problems.blocks;
  const canPublish = Object.keys(problems).length === 0;

  const cleanBlocks = (): CanvasBlock[] =>
    blocks.map(({ key: _key, ...b }) => {
      const p = { ...b.content_payload };
      if (b.block_type === 'LIST') p.items = (p.items as string[]).map((s) => s.trim()).filter(Boolean);
      for (const k of Object.keys(p)) if (p[k] === '') delete p[k];
      return { ...b, block_id: b.block_id && !b.block_id.startsWith('nuevo-') ? b.block_id : undefined, content_payload: p };
    });

  const cleanMeta = () => {
    const out: Record<string, string | number | boolean> = {};
    for (const rule of contract) {
      const v = meta[rule.field_key];
      if (v === undefined || v === '') continue;
      out[rule.field_key] = rule.expected_type === 'INT' ? Number(v) : v;
    }
    return out;
  };

  const input = (): DocumentInput => ({
    title: title.trim(), slug, template_id: templateId, metadata_values: cleanMeta(), canvas_blocks: cleanBlocks(),
  });

  // ---------- acciones ----------
  const run = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      if (id) {
        const r = await api.updateDocument(id, input());
        await load();
        return { id, recompiled: r.recompilation_triggered };
      }
      const r = await api.createDocument({ ...input(), content_type: contentType });
      setDirty(false);
      return { id: r.document_id, recompiled: false };
    });

  const submitReview = () => run(async () => { await api.submitReview(id!); await load(); });
  const publish = (override: boolean) => run(async () => { await api.publish(id!, override); await load(); });
  const archive = () => run(async () => { await api.archive(id!); await load(); });
  const remove = () => run(() => api.deleteDocument(id!));

  // ---------- canal de vista previa en tiempo real (WebSocket) ----------
  const ws = useRef<WebSocket | null>(null);
  useEffect(() => {
    if (!id || !doc || readOnly) {
      setSync({ state: 'local' });
      return;
    }
    let closed = false;
    let retry: number | undefined;
    const connect = () => {
      setSync({ state: 'conectando' });
      const socket = new WebSocket(api.livePreviewUrl(id));
      ws.current = socket;
      socket.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.sync_timestamp && !msg.error) setSync({ state: 'sincronizado', at: msg.sync_timestamp });
      };
      socket.onclose = () => {
        if (closed) return;
        setSync({ state: 'sin-conexion' });
        retry = window.setTimeout(connect, 4000); // reconexión automática
      };
    };
    connect();
    const beat = window.setInterval(() => ws.current?.readyState === 1 && ws.current.send(JSON.stringify({ type: 'ping' })), 30000);
    return () => {
      closed = true;
      window.clearTimeout(retry);
      window.clearInterval(beat);
      ws.current?.close();
    };
  }, [id, doc?.document_id, readOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!dirty || ws.current?.readyState !== 1) return;
    const t = window.setTimeout(() => {
      try {
        ws.current?.send(JSON.stringify({ delta_canvas_blocks: cleanBlocks(), delta_metadata_values: cleanMeta() }));
      } catch {
        /* el indicador mostrará sin conexión */
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [blocks, meta, dirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = {
    title,
    content_type: contentType,
    metadata_values: meta,
    canvas_blocks: blocks,
    published_at: doc?.published_at ?? null,
  };

  return {
    doc, templates, projects, template, contract, status, readOnly, loading, error, busy, dirty, metrics, sync,
    title, slug, contentType, templateId, meta, blocks, problems, canSave, canPublish, preview,
    changeTitle, changeSlug, changeMeta, changeType, changeTemplate,
    addBlock, updateBlock, moveBlock, removeBlock,
    save, submitReview, publish, archive, remove, reload: load,
  };
}

export type DocumentEditorVM = ReturnType<typeof useDocumentEditor>;
