import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import type { Task } from '../../api/types';
import { play } from '../../shared/sound';
import { fmtDay } from '../charts';
import { Button, ErrorBox, Field, fmtDate, Loading, PageHead, useLoad, useToast } from '../ui';

export function TasksPage() {
  const toast = useToast();
  const [done, setDone] = useState(false);
  const { data, error, reload } = useLoad(() => api.tasks(done), [done]);
  const projects = useLoad(() => api.projects());
  const [form, setForm] = useState({ title: '', project_id: '', due: '' });
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast('ok', message);
      reload();
      return true;
    } catch (err) {
      toast('error', (err as Error).message);
      return false;
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await run(() => api.createTask({ title: form.title, project_id: form.project_id || null, due: form.due || null }), 'Tarea creada')) {
      setForm({ title: '', project_id: '', due: '' });
      setDone(false);
    }
    setBusy(false);
  };
  const when = (t: Task) => (t.done_at ? `Terminada ${fmtDate(t.done_at)}` : t.due ? `${t.overdue ? '▲ Venció' : 'Vence'} el ${fmtDay(t.due, true)}` : 'Sin fecha');

  return (
    <>
      <PageHead kicker="Lo que sigue" title="Tareas" />
      <section className="panel" aria-label="Nueva tarea">
        <form className="inline-form inline-form--task" onSubmit={(e) => void submit(e)}>
          <Field label="Tarea"><input required minLength={3} maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Renovar el dominio" /></Field>
          <Field label="Negocio o proyecto">
            <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
              <option value="">Ninguno</option>
              {(projects.data ?? []).map((p) => <option key={p.project_id} value={p.project_id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Vence"><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
          <Button type="submit" variant="primary" disabled={busy}>Agregar</Button>
        </form>
      </section>
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Estado">
          {[false, true].map((d) => (
            <button key={String(d)} role="tab" className="tab" aria-selected={done === d} onClick={() => { play('click'); setDone(d); }}>{d ? 'Terminadas' : 'Pendientes'}</button>
          ))}
        </div>
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && (
        <section className="panel" aria-label={done ? 'Terminadas' : 'Pendientes'}>
          {data.length === 0 && <p className="muted">{done ? 'Aún no terminas ninguna tarea.' : 'No tienes tareas pendientes.'}</p>}
          <ul className="rows">
            {data.map((t) => (
              <li key={t.task_id} className="row">
                <input type="checkbox" className="task-check" checked={Boolean(t.done_at)} aria-label={`${t.done_at ? 'Reabrir' : 'Terminar'}: ${t.title}`}
                  onChange={() => void run(() => api.setTaskDone(t.task_id, !t.done_at), t.done_at ? 'Tarea reabierta' : 'Tarea terminada')} />
                <span className="row-main"><b className="wrap">{t.title}</b><span className={t.overdue ? 'overdue' : 'muted'}>{when(t)}{t.project && ` · ${t.project}`}</span></span>
                <button type="button" className="icon-btn" aria-label={`Eliminar ${t.title}`} onClick={() => void run(() => api.deleteTask(t.task_id), 'Tarea eliminada')}>✕</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
