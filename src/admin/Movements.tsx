// Captura y lista de ingresos y gastos. Lo que llega de una integración se corrige en su origen.
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { Movement, Project } from '../api/types';
import { fmtDay, fmtMoney } from './charts';
import { Button, Confirm, Field, useToast } from './ui';

const OWN_SOURCES = ['manual', 'agente', 'mcp'];
const localToday = () => new Date().toLocaleDateString('en-CA');

interface Props { projects: Project[]; projectId: string; list: Movement[] | null; error: string | null; onChange: () => void }

export function Movements({ projects, projectId, list, error, onChange }: Props) {
  const toast = useToast();
  const [form, setForm] = useState({ project_id: '', kind: 'GASTO' as Movement['kind'], amount: '', day: localToday(), concept: '' });
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState<Movement | null>(null);
  const project = form.project_id || projectId || projects.find((p) => p.kind === 'NEGOCIO')?.project_id || projects[0]?.project_id || '';
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createMovement({ project_id: project, kind: form.kind, amount: Number(form.amount), day: form.day, concept: form.concept });
      toast('ok', form.kind === 'GASTO' ? 'Gasto registrado' : 'Ingreso registrado');
      setForm((f) => ({ ...f, amount: '', concept: '' }));
      onChange();
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    const m = removing;
    setRemoving(null);
    if (!m) return;
    try {
      await api.deleteMovement(m.movement_id);
      toast('ok', 'Movimiento eliminado');
      onChange();
    } catch (err) {
      toast('error', (err as Error).message);
    }
  };
  const total = list?.length ?? 0;
  const shown = all ? list ?? [] : (list ?? []).slice(0, 8);

  return (
    <section className="panel" aria-label="Movimientos">
      <h2 className="panel-title">Movimientos</h2>
      <form className="inline-form" onSubmit={(e) => void submit(e)}>
        <Field label="Tipo"><select value={form.kind} onChange={set('kind')}><option value="GASTO">Gasto</option><option value="INGRESO">Ingreso</option></select></Field>
        <Field label="Monto"><input type="number" inputMode="decimal" min="0.01" step="0.01" required value={form.amount} onChange={set('amount')} placeholder="0.00" /></Field>
        <Field label="Concepto"><input required minLength={3} maxLength={160} value={form.concept} onChange={set('concept')} placeholder="Dominio, publicidad, anticipo…" /></Field>
        <Field label="Negocio"><select required value={project} onChange={set('project_id')}>{projects.map((p) => <option key={p.project_id} value={p.project_id}>{p.name}</option>)}</select></Field>
        <Field label="Fecha"><input type="date" required max={localToday()} value={form.day} onChange={set('day')} /></Field>
        <Button type="submit" variant="primary" disabled={busy || !project}>Registrar</Button>
      </form>
      {error && <p className="field-error">{error}</p>}
      {total === 0 && list && <p className="muted">Aún no hay movimientos.</p>}
      <ul className="rows">
        {shown.map((m) => (
          <li key={m.movement_id} className="row">
            <span className="row-main"><b>{m.concept}</b><span className="muted">{fmtDay(m.day, true)} · {m.project ?? 'Proyecto eliminado'}{m.source !== 'manual' && (OWN_SOURCES.includes(m.source) ? ` · por ${m.source === 'mcp' ? 'MCP' : 'el agente'}` : ' · sincronizado')}</span></span>
            <b className="amount">{m.kind === 'GASTO' ? '−' : '+'}{fmtMoney(Math.round(m.amount * 100))}</b>
            {OWN_SOURCES.includes(m.source)
              ? <button type="button" className="icon-btn" aria-label={`Eliminar ${m.concept}`} onClick={() => setRemoving(m)}>✕</button>
              : <span className="icon-gap" />}
          </li>
        ))}
      </ul>
      {total > 8 && <p><button type="button" className="link-btn" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver los ${total}`}</button></p>}
      <Confirm open={Boolean(removing)} danger title="Eliminar movimiento" text={`Se eliminará «${removing?.concept ?? ''}» y las gráficas se recalcularán.`} confirmLabel="Eliminar" onConfirm={() => void remove()} onCancel={() => setRemoving(null)} />
    </section>
  );
}
