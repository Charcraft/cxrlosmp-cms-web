// Estadísticas: dinero de los negocios, visitas y estado de los sitios. Todo sale de registros o mediciones reales.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { BusinessStats } from '../../api/types';
import { play } from '../../shared/sound';
import { BarList, bucketLabel, ColumnChart, Empty, Figure, fmtDay, fmtInt, fmtMoney, Kpi, MiniColumns, SERIES } from '../charts';
import { Movements } from '../Movements';
import { Button, ErrorBox, fmtDate, fmtSeconds, Loading, PageHead, useLoad, useToast } from '../ui';

type View = 'negocio' | 'visitas' | 'sitios';
const VIEWS: { view: View; to: string; label: string }[] = [
  { view: 'negocio', to: '/estadisticas', label: 'Dinero' },
  { view: 'visitas', to: '/estadisticas/visitas', label: 'Visitas' },
  { view: 'sitios', to: '/estadisticas/sitios', label: 'Sitios y código' },
];
const PERIODS = [{ days: 7, label: '7 días' }, { days: 30, label: '30 días' }, { days: 90, label: '90 días' }, { days: 365, label: '1 año' }];

export function StatsPage({ view }: { view: View }) {
  const [params, setParams] = useSearchParams();
  const days = PERIODS.find((p) => p.days === Number(params.get('dias')))?.days ?? 30;
  const setParam = (key: string, value: string) => {
    play('click');
    setParams((p) => {
      if (value) p.set(key, value);
      else p.delete(key);
      return p;
    }, { replace: true });
  };
  return (
    <>
      <PageHead kicker="Datos registrados o medidos, nada estimado" title="Estadísticas" />
      <div className="toolbar">
        <nav className="tabs" aria-label="Tipo de estadística">
          {VIEWS.map((v) => (
            <Link key={v.view} to={`${v.to}${v.view !== 'sitios' ? `?dias=${days}` : ''}`} className="tab" aria-current={v.view === view ? 'page' : undefined} onClick={() => play('click')}>{v.label}</Link>
          ))}
        </nav>
        {view !== 'sitios' && (
          <>
            <span className="spacer" />
            <div className="periods" role="group" aria-label="Periodo">
              {PERIODS.map((p) => <button key={p.days} type="button" aria-pressed={p.days === days} onClick={() => setParam('dias', String(p.days))}>{p.label}</button>)}
            </div>
          </>
        )}
      </div>
      {view === 'negocio' && <Business days={days} projectId={params.get('negocio') ?? ''} onProject={(id) => setParam('negocio', id)} />}
      {view === 'visitas' && <Traffic days={days} site={params.get('sitio') ?? ''} onSite={(s) => setParam('sitio', s)} />}
      {view === 'sitios' && <Sites />}
    </>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function change(b: BusinessStats): { note: string; tone?: 'up' | 'down' } {
  const prev = b.ingresos_periodo_anterior;
  if (prev === null) return { note: 'Sin periodo anterior para comparar' };
  if (prev === 0) return { note: 'El periodo anterior no tuvo ingresos' };
  const pct = Math.round(((b.ingresos - prev) / prev) * 100);
  return { note: `${pct > 0 ? '▲ +' : pct < 0 ? '▼ ' : ''}${pct}% contra ${fmtMoney(prev)} del periodo anterior`, tone: pct > 0 ? 'up' : pct < 0 ? 'down' : undefined };
}

function Business({ days, projectId, onProject }: { days: number; projectId: string; onProject: (id: string) => void }) {
  const projects = useLoad(() => api.projects());
  const stats = useLoad(() => api.business(days, projectId), [days, projectId]);
  const moves = useLoad(() => api.movements(projectId), [projectId]);
  const b = stats.data;
  if (stats.error) return <ErrorBox message={stats.error} onRetry={stats.reload} />;
  if (!b) return <Loading />;
  const series = [{ label: 'Ingresos', color: SERIES.a }, ...(b.hay_gastos ? [{ label: 'Gastos', color: SERIES.b }] : [])];
  const diff = change(b);
  const empty = !b.primer_registro && b.pedidos === 0 && b.pedidos_por_cobrar === 0;

  return (
    <>
      <div className="toolbar">
        <select aria-label="Negocio o proyecto" value={projectId} onChange={(e) => onProject(e.target.value)}>
          <option value="">Todos los negocios</option>
          {(projects.data ?? []).map((p) => <option key={p.project_id} value={p.project_id}>{p.name}</option>)}
        </select>
        {b.integraciones.map((i) => <span key={i.fuente} className="muted small">{i.negocio ?? i.fuente} se sincronizó {fmtDate(i.actualizado)}</span>)}
      </div>
      {empty ? (
        <Empty title="Todavía no hay ingresos ni gastos registrados">Registra el primero abajo o conecta un negocio para que lleguen solos.</Empty>
      ) : (
        <>
          <section className="kpis" aria-label="Resumen del periodo">
            <Kpi label="Ingresos" value={fmtMoney(b.ingresos)} note={diff.note} tone={diff.tone} />
            <Kpi label="Gastos" value={b.hay_gastos ? fmtMoney(b.gastos) : 'Sin registrar'} note={b.hay_gastos ? `Queda ${fmtMoney(b.neto)}` : 'Regístralos para ver tu ganancia'} />
            <Kpi label="Por cobrar" value={fmtMoney(b.por_cobrar)} note={b.pedidos_por_cobrar ? `${b.pedidos_por_cobrar} ${b.pedidos_por_cobrar === 1 ? 'pedido' : 'pedidos'}, de cualquier fecha` : 'Nada pendiente'} />
            <Kpi label="Pedidos nuevos" value={fmtInt(b.pedidos)} note={b.ticket_promedio !== null ? `${fmtMoney(Math.round(b.ticket_promedio / 100) * 100)} en promedio` : undefined} />
            {b.dias_entrega_mediana !== null && (
              <Kpi label="Entrega típica" value={b.dias_entrega_mediana < 1 ? 'El mismo día' : `${b.dias_entrega_mediana} ${b.dias_entrega_mediana === 1 ? 'día' : 'días'}`} note="Mediana desde que se pide" />
            )}
          </section>
          <Figure title={b.hay_gastos ? 'Ingresos y gastos' : 'Ingresos'} note={`Por ${b.unidad === 'dia' ? 'día' : b.unidad}, según la fecha de pago`} legend={series}
            table={{ head: [capital(b.unidad === 'dia' ? 'día' : b.unidad), ...series.map((s) => s.label)], rows: b.serie.map((s) => [bucketLabel(s.inicio, b.unidad), fmtMoney(s.ingresos), ...(b.hay_gastos ? [fmtMoney(s.gastos)] : [])]) }}>
            {b.ingresos + b.gastos > 0
              ? <ColumnChart label="Ingresos y gastos por periodo" unit={b.unidad} format={fmtMoney} minStep={100} series={series} points={b.serie.map((s) => ({ start: s.inicio, values: b.hay_gastos ? [s.ingresos, s.gastos] : [s.ingresos] }))} />
              : <Empty title="Sin movimientos en este periodo" />}
          </Figure>
          <div className="figs">
            {b.por_servicio.length > 0 && (
              <Figure title="Qué servicios venden más" note="Precio acordado de los pedidos del periodo"
                table={{ head: ['Servicio', 'Pedidos', 'Vendido'], rows: b.por_servicio.map((s) => [capital(s.servicio), s.pedidos, fmtMoney(s.vendido)]) }}>
                <BarList format={fmtMoney} rows={b.por_servicio.map((s) => ({ key: s.servicio, label: capital(s.servicio), value: s.vendido, hint: `${capital(s.servicio)}: ${s.pedidos} ${s.pedidos === 1 ? 'pedido' : 'pedidos'}` }))} />
              </Figure>
            )}
            {!projectId && b.por_negocio.length > 1 && (
              <Figure title="Ingresos por negocio" table={{ head: ['Negocio', 'Ingresos', 'Gastos'], rows: b.por_negocio.map((s) => [s.nombre, fmtMoney(s.ingresos), fmtMoney(s.gastos)]) }}>
                <BarList format={fmtMoney} rows={b.por_negocio.map((s) => ({ key: s.project_id, label: s.nombre, value: s.ingresos }))} />
              </Figure>
            )}
          </div>
        </>
      )}
      <Movements projects={projects.data ?? []} projectId={projectId} list={moves.data} error={moves.error} onChange={() => { stats.reload(); moves.reload(); }} />
    </>
  );
}

function Traffic({ days, site, onSite }: { days: number; site: string; onSite: (s: string) => void }) {
  const { data: v, error, reload } = useLoad(() => api.traffic(days, site), [days, site]);
  const projects = useLoad(() => api.projects());
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!v) return <Loading />;
  const unit = v.unidad === 'dia' ? 'día' : v.unidad;
  const siteName = (s: string) => (s === 'blog' ? 'Blog' : projects.data?.find((p) => p.slug === s)?.name ?? s);
  const pageName = (p: { sitio: string; pagina: string }) => `${siteName(p.sitio)} · ${p.pagina === '/' || p.pagina === 'inicio' ? 'Inicio' : p.pagina}`;
  return (
    <>
      <div className="toolbar">
        <select aria-label="Sitio" value={site} onChange={(e) => onSite(e.target.value)}>
          <option value="">Todos los sitios</option>
          {v.sitios.map((s) => <option key={s} value={s}>{siteName(s)}</option>)}
        </select>
        <span className="muted small">{v.primera_visita ? `Hay mediciones desde el ${fmtDay(v.primera_visita, true)}. ` : ''}Sin cookies; el blog no cuenta tus propias visitas.</span>
      </div>
      {v.visitas === 0 ? (
        <Empty title={v.primera_visita ? 'Sin visitas en este periodo' : 'Todavía no hay visitas medidas'}>{!v.primera_visita && 'El blog ya está contando. La primera visita de otra persona aparecerá aquí.'}</Empty>
      ) : (
        <>
          <section className="kpis" aria-label="Resumen de visitas">
            <Kpi label="Visitas" value={fmtInt(v.visitas)} />
            {v.visitantes_dia !== null && <Kpi label="Visitantes diarios" value={fmtInt(v.visitantes_dia)} note="Quien vuelve otro día cuenta de nuevo" />}
            {v.segundos_lectura_mediana !== null && <Kpi label="Tiempo de lectura" value={fmtSeconds(v.segundos_lectura_mediana)} note="Mediana en el blog" />}
          </section>
          <Figure title="Visitas" note={`Por ${unit}`} table={{ head: [capital(unit), 'Visitas'], rows: v.serie.map((s) => [bucketLabel(s.inicio, v.unidad), s.visitas]) }}>
            <ColumnChart label="Visitas por periodo" unit={v.unidad} format={fmtInt} series={[{ label: 'Visitas', color: SERIES.a }]} points={v.serie.map((s) => ({ start: s.inicio, values: [s.visitas] }))} />
          </Figure>
          <div className="figs">
            <Figure title="De dónde llegan"><BarList format={fmtInt} rows={v.origenes.map((o) => ({ key: o.origen, label: capital(o.origen.replaceAll('_', ' ')), value: o.visitas }))} /></Figure>
            <Figure title="Qué páginas ven"><BarList format={fmtInt} rows={v.paginas.map((p) => ({ key: `${p.sitio}/${p.pagina}`, label: pageName(p), value: p.visitas }))} /></Figure>
          </div>
        </>
      )}
    </>
  );
}

function Sites() {
  const toast = useToast();
  const { data, error, reload } = useLoad(() => api.sites());
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const check = async () => {
    setBusy(true);
    try {
      await api.checkSites();
      toast('ok', 'Sitios revisados');
      reload();
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="panel" aria-label="Sitios">
        <div className="panel-head">
          <h2 className="panel-title">Sitios</h2>
          <Button onClick={() => void check()} disabled={busy}>{busy ? 'Revisando…' : 'Revisar ahora'}</Button>
        </div>
        {data.sitios.length === 0 && <p className="muted">Ningún proyecto tiene una dirección web. Agrégala en Negocios y proyectos.</p>}
        <ul className="rows">
          {data.sitios.map((s) => (
            <li key={s.project_id} className="row">
              <span className="row-main"><a href={s.url} target="_blank" rel="noreferrer"><b>{s.nombre}</b></a><span className="muted">{s.error ?? (s.revisado ? `Revisado ${fmtDate(s.revisado)}` : 'Aún sin revisar')}</span></span>
              {s.disponibilidad !== null && <span className="site-num"><b>{s.disponibilidad}%</b><small>de {fmtInt(s.revisiones)} {s.revisiones === 1 ? 'revisión' : 'revisiones'}</small></span>}
              {s.ms_mediana !== null && <span className="site-num"><b>{fmtInt(s.ms_mediana)} ms</b><small>respuesta típica</small></span>}
              <span className={`state state--${s.en_linea === null ? 'none' : s.en_linea ? 'ok' : 'bad'}`}>{s.en_linea === null ? '○ Sin dato' : s.en_linea ? '● En línea' : '▲ Caído'}</span>
            </li>
          ))}
        </ul>
        <p className="muted small">Se revisan cada 10 minutos desde tu servidor. La disponibilidad cubre los últimos 30 días.</p>
      </section>
      <section className="panel" aria-label="Actividad de código">
        <h2 className="panel-title">Commits en 12 semanas</h2>
        {data.repositorios.length === 0 && <p className="muted">GitHub todavía no entrega la actividad. Se vuelve a pedir en la siguiente revisión.</p>}
        <ul className="rows">
          {data.repositorios.map((r) => (
            <li key={r.project_id} className="row">
              <span className="row-main"><a href={r.repo_url} target="_blank" rel="noreferrer"><b>{r.nombre}</b></a><span className="muted">Actualizado {fmtDate(r.actualizado)}</span></span>
              <MiniColumns values={r.semanas} label={`Commits por semana, de la más antigua a la actual: ${r.semanas.join(', ')}`} />
              <b className="amount">{fmtInt(r.commits)}</b>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
