// Conversación con el agente. El historial vive en esta pestaña; los cambios delicados esperan aprobación.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { AgentEvent, AgentStatus, ChatMessage, ToolCall } from '../api/types';
import { play } from '../shared/sound';
import { Empty } from './charts';
import { Button } from './ui';

const KEY = 'cms.chat';
const EXAMPLES = ['¿Qué tengo pendiente hoy?', '¿Cuánto ingresó este mes y qué falta cobrar?', '¿Están en línea mis sitios?', 'Crea una tarea para revisar mi landing el lunes'];

const load = (): ChatMessage[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as ChatMessage[];
  } catch {
    return [];
  }
};

/** Llamadas del último turno que todavía no tienen resultado: esperan tu aprobación. */
const waiting = (messages: ChatMessage[]): ToolCall[] => {
  const answered = new Set(messages.map((m) => m.tool_call_id));
  const last = [...messages].reverse().find((m) => m.role === 'assistant');
  return (last?.tool_calls ?? []).filter((c) => !answered.has(c.id));
};

type ToolEvent = Extract<AgentEvent, { type: 'tool' }>;

export function AgentChat({ status }: { status: AgentStatus }) {
  const [messages, setMessages] = useState<ChatMessage[]>(load);
  const [live, setLive] = useState<{ text: string; tools: ToolEvent[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [seconds, setSeconds] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const busy = live !== null;
  const titleOf = (name: string) => status.tools.find((t) => t.name === name)?.title ?? name;
  const pending = busy ? [] : waiting(messages);

  useEffect(() => sessionStorage.setItem(KEY, JSON.stringify(messages)), [messages]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages, live, error]);
  useEffect(() => { if (status.configured) void api.warmAgent().catch(() => undefined); }, [status.configured]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const run = async (history: ChatMessage[], decisions: Record<string, boolean> = {}) => {
    setError(null);
    setMessages(history);
    setLive({ text: '', tools: [] });
    const ctrl = new AbortController();
    abort.current = ctrl;
    let finished = false;
    try {
      await api.chat(history, decisions, (e) => {
        if (e.type === 'delta') setLive((l) => l && { ...l, text: l.text + e.text });
        if (e.type === 'tool') setLive((l) => l && { text: '', tools: [...l.tools, e] });
        if (e.type === 'error') setError(e.text);
        if (e.type === 'done') {
          finished = true;
          setMessages([...history, ...e.messages]);
        }
      }, ctrl.signal);
      if (finished) play('open');
      else setError('La respuesta se cortó. Revisa la Bitácora para ver si alcanzó a hacer algún cambio.');
    } catch (err) {
      setError(ctrl.signal.aborted ? 'Detenido. Si ya había empezado un cambio, aparece en la Bitácora.' : (err as Error).message);
    } finally {
      setLive(null);
    }
  };

  const ask = (content: string) => {
    if (!content.trim() || busy || pending.length) return;
    setText('');
    // Si el intento anterior falló, su pregunta quedó sin respuesta: se reemplaza por la nueva.
    const base = messages[messages.length - 1]?.role === 'user' ? messages.slice(0, -1) : messages;
    void run([...base, { role: 'user', content: content.trim() }]);
  };
  const decide = (ok: boolean) => void run(messages, Object.fromEntries(pending.map((c) => [c.id, ok])));

  if (!status.configured) {
    return (
      <Empty title="El agente de la consola no tiene un modelo conectado">
        Define AGENT_PROVIDER y AGENT_MODEL en el servidor. Mientras tanto puedes manejar el CMS desde Claude Code u otro cliente: <Link to="/agente/mcp">conectar por MCP</Link>.
      </Empty>
    );
  }

  return (
    <section className="chat" aria-label="Conversación con el agente">
      <div className="chat-log" role="log" ref={log}>
        {messages.length === 0 && !live && (
          <div className="chat-start">
            <h2>¿Qué hacemos?</h2>
            <p>Consulta tus datos reales y prepara contenido. Antes de publicar, eliminar o registrar dinero te pide aprobación.</p>
            <div>{EXAMPLES.map((e) => <button key={e} type="button" onClick={() => ask(e)}>{e}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => <Message key={i} m={m} all={messages} titleOf={titleOf} />)}
        {live?.tools.map((t) => <ToolLine key={t.id} title={t.title} ok={t.ok} result={t.result} args={t.args} />)}
        {live && (live.text
          ? <div className="msg msg--agent"><Rich text={live.text} /></div>
          : (
            <p className="loading"><span className="loading-dot" /> {seconds > 12 && status.provider === 'ollama'
              ? `Pensando en tu servidor… ${seconds} s. La primera respuesta puede tardar más de un minuto.`
              : `Pensando… ${seconds} s`}</p>
          ))}
        {pending.length > 0 && (
          <div className="approve" role="group" aria-label="Aprobación">
            <h3>{pending.length === 1 ? '¿Apruebas este cambio?' : `¿Apruebas estos ${pending.length} cambios?`}</h3>
            {pending.map((c) => (
              <div key={c.id}>
                <b>{titleOf(c.name)}</b>
                <dl>{Object.entries(c.args).map(([k, v]) => <div key={k}><dt>{k.replaceAll('_', ' ')}</dt><dd>{typeof v === 'object' ? JSON.stringify(v) : v === true ? 'sí' : v === false ? 'no' : String(v)}</dd></div>)}</dl>
              </div>
            ))}
            <div className="form-actions">
              <Button variant="primary" onClick={() => decide(true)}>Aprobar</Button>
              <Button onClick={() => decide(false)}>No hacerlo</Button>
            </div>
          </div>
        )}
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <textarea rows={2} value={text} aria-label="Mensaje para el agente" disabled={pending.length > 0}
          placeholder={pending.length ? 'Primero aprueba o rechaza el cambio' : 'Escribe qué necesitas'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            ask(text);
          }} />
        {busy
          ? <Button onClick={() => abort.current?.abort()}>Detener</Button>
          : <Button type="submit" variant="primary" disabled={!text.trim() || pending.length > 0}>Enviar</Button>}
      </form>
      <p className="chat-foot muted small">
        Modelo {status.model}{status.provider === 'ollama' ? ', en tu propio servidor.' : '.'} Puede equivocarse: abre cada consulta para ver el dato original.
        {messages.length > 0 && !busy && <> <button type="button" className="link-btn" onClick={() => { setMessages([]); setError(null); }}>Nueva conversación</button></>}
      </p>
    </section>
  );
}

function Message({ m, all, titleOf }: { m: ChatMessage; all: ChatMessage[]; titleOf: (n: string) => string }) {
  if (m.role === 'user') return <div className="msg msg--user">{m.content}</div>;
  if (m.role === 'tool') {
    const call = all.flatMap((x) => x.tool_calls ?? []).find((c) => c.id === m.tool_call_id);
    const ok = !m.content.startsWith('Error:') && !m.content.startsWith('El usuario NO');
    return <ToolLine title={titleOf(m.name ?? '')} ok={ok} result={m.content} args={call?.args ?? {}} />;
  }
  return m.content.trim() ? <div className="msg msg--agent"><Rich text={m.content} /></div> : null;
}

function ToolLine({ title, ok, result, args }: { title: string; ok: boolean; result: string; args: Record<string, unknown> }) {
  let pretty = result;
  let done: string | undefined;
  try {
    const value = JSON.parse(result) as { hecho?: string };
    pretty = JSON.stringify(value, null, 2);
    done = value.hecho;
  } catch { /* texto simple o recortado */ }
  const reason = result.startsWith('El usuario NO') ? 'no aprobado' : result.replace(/^Error: /, '').slice(0, 160);
  return (
    <details className={`tool ${ok ? '' : 'is-bad'}`}>
      <summary>{ok ? '✓' : '✕'} {done ?? title}{!ok && <span> · {reason}</span>}</summary>
      {Object.keys(args).length > 0 && <pre>{JSON.stringify(args, null, 2)}</pre>}
      <pre>{pretty}</pre>
    </details>
  );
}

/** Markdown mínimo y seguro (nunca interpreta HTML): párrafos, listas, negritas y código. */
function Rich({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
      if (/^\*\*[^*]+\*\*$/.test(p)) return <b key={i}>{p.slice(2, -2)}</b>;
      if (/^`[^`]+`$/.test(p)) return <code key={i}>{p.slice(1, -1)}</code>;
      return p;
    });
  const item = /^\s*([-*•]|\d+\.)\s+/;
  return (
    <>
      {text.trim().split(/\n{2,}/).map((block, i) => {
        const lines = block.split('\n').filter((l) => l.trim());
        if (lines.length > 0 && lines.every((l) => item.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(item, ''))}</li>)}</ul>;
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l.replace(/^#{1,6}\s+/, '').replace(/^\s*[-*]\s+/, '• '))}</span>)}</p>;
      })}
    </>
  );
}
