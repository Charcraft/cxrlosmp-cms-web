// Gráficas de la consola en SVG propio. Solo dibujan los datos que reciben; sin datos muestran por qué.
// Colores validados sobre --card (contraste y daltonismo); el texto nunca usa el color de la serie.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Unit } from '../api/types';

export const SERIES = { a: '#3987e5', b: '#d95926' };

const money0 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
export const fmtMoney = (cents: number) => (cents % 100 === 0 ? money0 : money2).format(cents / 100);
export const fmtInt = (n: number) => n.toLocaleString('es-MX');

/** Las fechas llegan como AAAA-MM-DD del negocio: se leen como día local, no como UTC. */
const parseDay = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
};
export const fmtDay = (d: string, withYear = false) =>
  parseDay(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }) });
export const bucketLabel = (d: string, unit: Unit) =>
  unit === 'mes' ? parseDay(d).toLocaleDateString('es-MX', { month: 'short', year: '2-digit' }) : fmtDay(d);
const bucketTitle = (d: string, unit: Unit) =>
  unit === 'mes' ? parseDay(d).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) : unit === 'semana' ? `Semana del ${fmtDay(d)}` : fmtDay(d, true);

export function Figure({ title, note, legend, table, children }: {
  title: string; note?: string; legend?: { label: string; color: string }[]; table?: { head: string[]; rows: (string | number)[][] }; children: ReactNode;
}) {
  return (
    <figure className="fig">
      <figcaption>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </figcaption>
      {legend && legend.length > 1 && (
        <ul className="fig-legend">{legend.map((l) => <li key={l.label}><i style={{ background: l.color }} />{l.label}</li>)}</ul>
      )}
      {children}
      {table && table.rows.length > 0 && (
        <details className="fig-table">
          <summary>Ver como tabla</summary>
          <div><table>
            <thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
          </table></div>
        </details>
      )}
    </figure>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="fig-empty"><b>{title}</b>{children && <p>{children}</p>}</div>;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Escala con marcas redondas. `minStep` evita medias visitas o fracciones de peso. */
function ticks(max: number, minStep: number) {
  const raw = Math.max(max / 4, minStep);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw && s % minStep === 0) ?? 10 * pow;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

const column = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

export function ColumnChart({ points, series, unit, format, minStep = 1, label }: {
  points: { start: string; values: number[] }[]; series: { label: string; color: string }[]; unit: Unit; format: (n: number) => string; minStep?: number; label: string;
}) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const H = 240, top = 22, bottom = 28;
  const scale = ticks(Math.max(0, ...points.flatMap((p) => p.values)), minStep);
  const max = scale[scale.length - 1];
  const left = Math.max(...scale.map((t) => format(t).length)) * 7 + 12;
  const plotH = H - top - bottom;
  const band = Math.max(0, width - left - 4) / Math.max(points.length, 1);
  const barW = Math.max(2, Math.min(24, (band * 0.7 - 2 * (series.length - 1)) / series.length));
  const y = (v: number) => top + plotH * (1 - v / max);
  const every = Math.max(1, Math.ceil(58 / Math.max(band, 1)));
  const peak = series.length === 1 ? points.reduce((best, p, i) => (p.values[0] > points[best].values[0] ? i : best), 0) : -1;
  const current = active === null ? null : points[active];

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} role="group" aria-label={label}>
          {scale.map((t) => (
            <g key={t}>
              <line x1={left} x2={width} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
              <text x={left - 8} y={y(t) + 4} textAnchor="end">{format(t)}</text>
            </g>
          ))}
          {points.map((p, i) => {
            const cx = left + band * i + band / 2;
            const x0 = cx - (barW * series.length + 2 * (series.length - 1)) / 2;
            return (
              <g key={p.start}>
                {active === i && <rect x={left + band * i} y={top} width={band} height={plotH} className="band" />}
                {p.values.map((v, s) => v > 0 && <path key={s} d={column(x0 + s * (barW + 2), y(v), barW, y(0) - y(v))} fill={series[s].color} />)}
                {i === peak && p.values[0] > 0 && active === null && <text x={cx} y={y(p.values[0]) - 7} textAnchor="middle" className="strong">{format(p.values[0])}</text>}
                {i % every === 0 && <text x={cx} y={H - 8} textAnchor="middle">{bucketLabel(p.start, unit)}</text>}
                <rect x={left + band * i} y={top} width={band} height={plotH + bottom} fill="transparent" tabIndex={0} role="img"
                  aria-label={`${bucketTitle(p.start, unit)}: ${series.map((s, k) => `${s.label} ${format(p.values[k])}`).join(', ')}`}
                  onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} />
              </g>
            );
          })}
        </svg>
      )}
      {current && active !== null && (
        <div className="tip" aria-hidden="true" style={active < points.length / 2 ? { left: left + band * (active + 1) + 6 } : { right: width - left - band * active + 6 }}>
          <b>{bucketTitle(current.start, unit)}</b>
          {series.map((s, k) => <span key={s.label}><i style={{ background: s.color }} />{s.label}<strong>{format(current.values[k])}</strong></span>)}
        </div>
      )}
    </div>
  );
}

/** Barras horizontales: nombre, barra y un solo número. El detalle va en `hint` y en la tabla. */
export function BarList({ rows, format }: { rows: { key: string; label: string; value: number; hint?: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.key} title={r.hint ?? `${r.label}: ${format(r.value)}`}>
          <span className="bars-label">{r.label}</span>
          <span className="bars-track">{r.value > 0 && <i style={{ width: `${(r.value / max) * 100}%` }} />}</span>
          <b>{format(r.value)}</b>
        </li>
      ))}
    </ul>
  );
}

export function MiniColumns({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const h = (v: number) => Math.max(3, (v / max) * 29);
  return (
    <svg className="mini" width={values.length * 10} height={32} role="img" aria-label={label}>
      <title>{label}</title>
      <line x1={0} x2={values.length * 10} y1={31.5} y2={31.5} className="axis" />
      {values.map((v, i) => v > 0 && <path key={i} d={column(i * 10 + 1, 31 - h(v), 8, h(v))} fill={SERIES.a} />)}
    </svg>
  );
}

export function Kpi({ label, value, note, tone }: { label: string; value: string; note?: ReactNode; tone?: 'up' | 'down' }) {
  return (
    <div className="kpi">
      <span>{label}</span>
      <b>{value}</b>
      {note && <small className={tone ? `is-${tone}` : ''}>{note}</small>}
    </div>
  );
}
