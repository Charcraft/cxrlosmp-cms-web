// Agente del CMS: conversación en la consola, llaves para conectarlo por MCP y bitácora de lo que cambió.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { AgentStatus, McpToken, Scope } from '../../api/types';
import { play } from '../../shared/sound';
import { AgentChat } from '../AgentChat';
import { Button, Confirm, ErrorBox, Field, fmtDate, Loading, PageHead, useLoad, useToast } from '../ui';

type View = 'conversar' | 'mcp' | 'bitacora';
const VIEWS: { view: View; to: string; label: string }[] = [
  { view: 'conversar', to: '/agente', label: 'Conversar' },
  { view: 'mcp', to: '/agente/mcp', label: 'Conectar por MCP' },
  { view: 'bitacora', to: '/agente/bitacora', label: 'Bitácora' },
];
const SCOPES: { value: Scope; label: string; help: string }[] = [
  { value: 'lectura', label: 'Solo lectura', help: 'Consulta contenido, dinero, visitas y tareas.' },
  { value: 'edicion', label: 'Leer y preparar', help: 'Además crea y edita borradores, tareas, movimientos y proyectos. No publica ni elimina.' },
  { value: 'total', label: 'Control total', help: 'Además publica, archiva y elimina. El cliente que conectes decide si te pide confirmación.' },
];
const scopeLabel = (s: Scope) => SCOPES.find((x) => x.value === s)!.label;

export function AgentPage({ view }: { view: View }) {
  const { data, error, reload } = useLoad(() => api.agent());
  return (
    <>
      <PageHead kicker="Maneja el CMS con palabras" title="Agente y MCP" />
      <div className="toolbar">
        <nav className="tabs" aria-label="Agente">
          {VIEWS.map((v) => <Link key={v.view} to={v.to} className="tab" aria-current={v.view === view ? 'page' : undefined} onClick={() => play('click')}>{v.label}</Link>)}
        </nav>
      </div>
      {view === 'bitacora' && <Log />}
      {view !== 'bitacora' && error && <ErrorBox message={error} onRetry={reload} />}
      {view !== 'bitacora' && !data && !error && <Loading />}
      {data && view === 'conversar' && <AgentChat status={data} />}
      {data && view === 'mcp' && <Mcp status={data} />}
    </>
  );
}

function Copy({ text, label }: { text: string; label: string }) {
  const toast = useToast();
  const copy = () => navigator.clipboard.writeText(text).then(() => toast('ok', 'Copiado'), () => toast('error', 'No se pudo copiar. Selecciona el texto.'));
  return <div className="copy"><span>{label}</span><pre>{text}</pre><Button onClick={() => void copy()}>Copiar</Button></div>;
}

function Mcp({ status }: { status: AgentStatus }) {
  const toast = useToast();
  const { data, error, reload } = useLoad(() => api.tokens());
  const [name, setName] = useState('');
  const [scope, setScope] = useState<Scope>('edicion');
  const [fresh, setFresh] = useState<McpToken | null>(null);
  const [removing, setRemoving] = useState<McpToken | null>(null);
  const auth = `Bearer ${fresh?.token ?? 'TU_LLAVE'}`;

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setFresh(await api.createToken(name, scope));
      setName('');
      reload();
      toast('ok', 'Llave creada. Cópiala ahora.');
    } catch (err) {
      toast('error', (err as Error).message);
    }
  };
  const revoke = async () => {
    const t = removing;
    setRemoving(null);
    if (!t) return;
    try {
      await api.revokeToken(t.token_id);
      if (fresh?.token_id === t.token_id) setFresh(null);
      toast('ok', 'Llave revocada');
      reload();
    } catch (err) {
      toast('error', (err as Error).message);
    }
  };

  return (
    <>
      <section className="panel" aria-label="Nueva llave">
        <h2 className="panel-title">Nueva llave</h2>
        <form className="inline-form inline-form--key" onSubmit={(e) => void create(e)}>
          <Field label="Dónde la usarás"><input required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Claude Code en mi laptop" /></Field>
          <Field label="Permiso"><select value={scope} onChange={(e) => setScope(e.target.value as Scope)}>{SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
          <Button type="submit" variant="primary">Crear llave</Button>
        </form>
        <p className="muted small">{SCOPES.find((s) => s.value === scope)!.help}</p>
      </section>
      {fresh && <p className="notice" role="status">La llave se muestra una sola vez. Ya está puesta en los ejemplos de abajo: copia el que necesites.</p>}
      <section className="panel" aria-label="Conectar">
        <h2 className="panel-title">Conectar</h2>
        <Copy label="Claude Code" text={`claude mcp add --scope user --transport http cms-cxrlosmp ${api.mcpUrl} --header "Authorization: ${auth}"`} />
        <Copy label="Cursor y otros clientes con archivo mcp.json" text={JSON.stringify({ mcpServers: { 'cms-cxrlosmp': { url: api.mcpUrl, headers: { Authorization: auth } } } }, null, 2)} />
      </section>
      <section className="panel" aria-label="Llaves activas">
        <h2 className="panel-title">Llaves activas</h2>
        {error && <ErrorBox message={error} onRetry={reload} />}
        {data?.length === 0 && <p className="muted">No hay llaves. Nadie puede entrar por MCP.</p>}
        <ul className="rows">
          {(data ?? []).map((t) => (
            <li key={t.token_id} className="row">
              <span className="row-main"><b>{t.name}</b><span className="muted">{scopeLabel(t.scope)} · {t.last_used_at ? `Usada ${fmtDate(t.last_used_at)}` : 'Sin usar'}</span></span>
              <Button variant="danger" onClick={() => setRemoving(t)}>Revocar</Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel" aria-label="Herramientas">
        <h2 className="panel-title">Herramientas</h2>
        {SCOPES.map((s) => {
          const list = status.tools.filter((t) => t.scope === s.value);
          return (
            <details key={s.value} className="tools-group">
              <summary>{s.label}<span className="muted">{list.length} herramientas</span></summary>
              <dl>{list.map((t) => <div key={t.name}><dt>{t.title}</dt><dd>{t.description}</dd></div>)}</dl>
            </details>
          );
        })}
      </section>
      <Confirm open={Boolean(removing)} danger title="Revocar llave" text={`«${removing?.name ?? ''}» dejará de funcionar de inmediato.`} confirmLabel="Revocar" onConfirm={() => void revoke()} onCancel={() => setRemoving(null)} />
    </>
  );
}

function Log() {
  const { data, error, reload } = useLoad(() => api.activity());
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <section className="panel" aria-label="Bitácora">
      <h2 className="panel-title">Cambios del agente y de MCP</h2>
      {data.length === 0 && <p className="muted">Ni el agente ni un cliente MCP han cambiado algo todavía.</p>}
      <ul className="rows">
        {data.map((a) => <li key={a.activity_id} className="row"><span className="row-main"><b className="wrap">{a.detail}</b><span className="muted">{a.actor} · {a.title} · {fmtDate(a.at)}</span></span></li>)}
      </ul>
    </section>
  );
}
