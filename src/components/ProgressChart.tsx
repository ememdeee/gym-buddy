import { useRef } from "react";
import { shortDate } from "../app/format";
import { fmtKg } from "../coach/progression";

const INK = "#2B2B31";
const SUB = "#8E8E97";
const W = 320;
const H = 190;
const LEFT = 34;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 24;

export interface ChartSeries {
  label: string;
  values: (number | null)[];
  tone: "main" | "sub";
}

/** Round steps (1, 2, 2.5, 5 × 10ⁿ) that cover the data with some air around it. */
export function niceTicks(min: number, max: number): number[] {
  // A 2.5 kg step should not look like a mountain.
  const span = Math.max(max - min, Math.abs(max) * 0.1, 2);
  const mid = (min + max) / 2;
  const lo = Math.max(0, mid - span * 0.6);
  const hi = lo + span * 1.2;
  const raw = (hi - lo) / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let t = Math.floor(lo / step) * step; ; t += step) {
    ticks.push(Math.round(t * 100) / 100);
    if (t >= Math.max(hi, max)) break;
  }
  return ticks;
}

/** Hand-drawn line chart: time on x, one shared y axis. Tap or drag to pick a point. */
export function ProgressChart({ dates, series, records, pains, inverted = false, selected, onSelect, label }: {
  dates: string[];
  series: ChartSeries[];
  records?: boolean[];
  pains?: boolean[];
  /** Assisted machines: less help is better, so small numbers go on top. */
  inverted?: boolean;
  selected: number;
  onSelect: (i: number) => void;
  label: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const times = dates.map((d) => new Date(d).getTime());
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  if (!dates.length || !all.length) return null;

  const t0 = times[0];
  const t1 = times[times.length - 1];
  const x = (i: number) => (t1 === t0 ? (LEFT + W - RIGHT) / 2 : LEFT + 6 + ((times[i] - t0) / (t1 - t0)) * (W - LEFT - RIGHT - 12));
  const ticks = niceTicks(Math.min(...all), Math.max(...all));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const y = (v: number) => {
    const f = (v - lo) / (hi - lo);
    return TOP + (inverted ? f : 1 - f) * (H - TOP - BOTTOM);
  };

  const pick = (clientX: number) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box?.width) return;
    const px = ((clientX - box.left) / box.width) * W;
    let near = 0;
    for (let i = 1; i < dates.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(near) - px)) near = i;
    onSelect(near);
  };

  // Marks sit on the main line, or on the next line when the main one has no value there.
  const markY = (i: number) => {
    const v = series.map((s) => s.values[i]).find((n) => n != null);
    return v == null ? null : y(v);
  };
  const dots = dates.length <= 24;
  const sel = Math.min(Math.max(selected, 0), dates.length - 1);

  return (
    <svg
      ref={svg}
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label={`${label}. Geser atau pakai panah kiri dan kanan untuk pilih sesi.`}
      tabIndex={0}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && pick(e.clientX)}
      onKeyDown={(e) => {
        const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        onSelect(Math.min(dates.length - 1, Math.max(0, sel + step)));
      }}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} stroke="#E8E8E4" strokeWidth="1" />
          <text x={LEFT - 6} y={y(t) + 4} textAnchor="end">{fmtKg(t)}</text>
        </g>
      ))}
      {dates.length === 1 || t0 === t1 ? (
        <text x={x(0)} y={H - 6} textAnchor="middle">{shortDate(new Date(t0))}</text>
      ) : (
        <>
          <text x={LEFT} y={H - 6}>{shortDate(new Date(t0))}</text>
          <text x={W - RIGHT} y={H - 6} textAnchor="end">{shortDate(new Date(t1))}</text>
        </>
      )}
      <line x1={x(sel)} x2={x(sel)} y1={TOP} y2={H - BOTTOM} stroke="#C9C9C4" strokeWidth="1.5" strokeDasharray="3 3" />

      {[...series].reverse().map((s) => {
        const pts = s.values.flatMap((v, i) => (v == null ? [] : [{ i, px: x(i), py: y(v) }]));
        const color = s.tone === "main" ? INK : SUB;
        return (
          <g key={s.label}>
            <polyline points={pts.map((p) => `${p.px},${p.py}`).join(" ")} fill="none" stroke={color} strokeWidth={s.tone === "main" ? 2.5 : 2} strokeDasharray={s.tone === "sub" ? "5 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p) => (dots || p.i === sel) && <circle key={p.i} cx={p.px} cy={p.py} r={s.tone === "main" ? 4 : 3.2} fill={color} stroke="#fff" strokeWidth="1.5" />)}
          </g>
        );
      })}
      {dates.map((d, i) => {
        const my = markY(i);
        if (my == null) return null;
        return (
          <g key={`${d}-${i}`}>
            {records?.[i] && <circle data-mark="record" cx={x(i)} cy={my} r={dots ? 5.5 : 4} fill="#FFC233" stroke={INK} strokeWidth="1.8" />}
            {pains?.[i] && <path data-mark="pain" d={`M${x(i) - 4} ${H - BOTTOM - 10}l8 8m0 -8l-8 8`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />}
          </g>
        );
      })}
    </svg>
  );
}

export function Sparkline({ values, inverted = false }: { values: number[]; inverted?: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => {
    const f = max === min ? 0.5 : (v - min) / (max - min);
    return [3 + (i / (values.length - 1)) * 46, 3 + (inverted ? f : 1 - f) * 18];
  });
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg width="52" height="24" viewBox="0 0 52 24" aria-hidden="true" style={{ flex: "none" }}>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={SUB} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={ex} cy={ey} r="3" fill={INK} />
    </svg>
  );
}
