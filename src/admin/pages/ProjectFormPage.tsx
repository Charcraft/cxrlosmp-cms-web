// Vista separada para crear o editar un negocio o proyecto.
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { ProjectInput, ProjectKind, ProjectStatus } from '../../api/types';
import { PROJECT_STATUS_LABEL } from '../../api/types';
import { Button, Confirm, ErrorBox, Field, Loading, PageHead, useToast } from '../ui';
import { slugify } from '../viewmodels/useDocumentEditor';

const EMPTY: ProjectInput = {
  name: '', slug: '', kind: 'PROYECTO', status: 'EN_DESARROLLO', summary: '', url: null, repo_url: null,
  stack: [], featured_on_landing: false, sort_order: 0,
};

export function ProjectFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState<ProjectInput>(EMPTY);
  const [stackText, setStackText] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [askDelete, setAskDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.projects()
      .then((list) => {
        const p = list.find((x) => x.project_id === id);
        if (!p) throw new Error('Proyecto no encontrado.');
        const { project_id: _a, updated_at: _b, ...rest } = p;
        setForm(rest);
        setStackText(p.stack.join(', '));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;

  const set = <K extends keyof ProjectInput>(k: K, v: ProjectInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const urlOk = (u: string | null) => !u || /^https?:\/\//.test(u);
  const problems = {
    name: form.name.trim().length < 2 ? 'Escribe el nombre.' : '',
    summary: form.summary.trim().length < 10 ? 'Mínimo 10 caracteres.' : '',
    url: urlOk(form.url) ? '' : 'Debe empezar con https://',
    repo_url: urlOk(form.repo_url) ? '' : 'Debe empezar con https://',
  };
  const valid = Object.values(problems).every((p) => !p);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    const body: ProjectInput = {
      ...form,
      slug: form.slug || slugify(form.name),
      url: form.url || null,
      repo_url: form.repo_url || null,
      stack: stackText.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (id) await api.updateProject(id, body);
      else await api.createProject(body);
      toast('ok', id ? 'Cambios guardados.' : 'Registrado.');
      navigate('/proyectos');
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead kicker={id ? 'Editar' : 'Nuevo registro'} title={form.name || (form.kind === 'NEGOCIO' ? 'Nuevo negocio' : 'Nuevo proyecto')} />
      <form className="card form-narrow" onSubmit={submit}>
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          {(['PROYECTO', 'NEGOCIO'] as ProjectKind[]).map((k) => (
            <label key={k} className={form.kind === k ? 'is-on' : ''}>
              <input type="radio" name="kind" checked={form.kind === k} onChange={() => set('kind', k)} />
              {k === 'NEGOCIO' ? 'Negocio' : 'Proyecto'}
            </label>
          ))}
        </div>
        <Field label="Nombre" error={problems.name}>
          <input value={form.name} onChange={(e) => { set('name', e.target.value); if (!id) set('slug', slugify(e.target.value)); }} />
        </Field>
        <Field label="Resumen" hint="Una o dos frases: qué es y para quién." error={problems.summary}>
          <textarea rows={3} value={form.summary} onChange={(e) => set('summary', e.target.value)} />
        </Field>
        <div className="grid2">
          <Field label="Estado">
            <select value={form.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
              {Object.entries(PROJECT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Orden" hint="Menor aparece primero.">
            <input type="number" value={form.sort_order} onChange={(e) => set('sort_order', Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Sitio o demo" error={problems.url}>
          <input type="url" placeholder="https://…" value={form.url ?? ''} onChange={(e) => set('url', e.target.value)} />
        </Field>
        <Field label="Repositorio" error={problems.repo_url}>
          <input type="url" placeholder="https://github.com/…" value={form.repo_url ?? ''} onChange={(e) => set('repo_url', e.target.value)} />
        </Field>
        <Field label="Tecnologías" hint="Separadas por comas.">
          <input value={stackText} onChange={(e) => setStackText(e.target.value)} placeholder="React, FastAPI, Postgres" />
        </Field>
        <label className="check">
          <input type="checkbox" checked={form.featured_on_landing} onChange={(e) => set('featured_on_landing', e.target.checked)} />
          Mostrar en la landing
        </label>
        <div className="form-actions">
          {id && <Button variant="danger" onClick={() => setAskDelete(true)}>Eliminar</Button>}
          <span className="spacer" />
          <Button onClick={() => navigate('/proyectos')}>Cancelar</Button>
          <Button variant="primary" type="submit" disabled={!valid || busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
      <Confirm
        open={askDelete}
        title={`¿Eliminar ${form.name}?`}
        text="Se quita del CMS y de la landing en la siguiente compilación."
        confirmLabel="Eliminar"
        danger
        onCancel={() => setAskDelete(false)}
        onConfirm={async () => {
          setAskDelete(false);
          try {
            await api.deleteProject(id!);
            toast('ok', 'Eliminado.');
            navigate('/proyectos');
          } catch (err) {
            toast('error', (err as Error).message);
          }
        }}
      />
    </>
  );
}
