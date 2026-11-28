import { useMemo, useState } from 'react';
import type { EloPoint, MoveRecord } from '../state/types';
import { CLASS_META } from '../lib/evaluation';

/** Smooth path through points (Catmull-Rom → Bezier). */
function smooth(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return pts.length ? `M${pts[0].x},${pts[0].y}` : '';
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }
  return d;
}

const TIER_MARKS = [
  { elo: 400, label: 'Beginner' },
  { elo: 1200, label: 'Intermediate' },
  { elo: 2200, label: 'Pro' },
];

export function EloChart({ history, current, height = 150, compact = false }: { history: EloPoint[]; current: number; height?: number; compact?: boolean }) {
  const W = 320;
  const H = height;
  const pad = { l: compact ? 8 : 34, r: 12, t: 16, b: 22 };
  const pts = history.length ? history : [{ date: Date.now(), elo: current, reason: 'Start' }];
  const series = pts.length === 1 ? [pts[0], { ...pts[0], date: pts[0].date + 1 }] : pts;
  const lo = Math.min(300, ...series.map((p) => p.elo)) - 50;
  const hi = Math.max(2400, ...series.map((p) => p.elo)) + 50;
  const y = (e: number) => pad.t + (1 - (e - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const x = (i: number) => pad.l + (i / Math.max(1, series.length - 1)) * (W - pad.l - pad.r);
  const points = series.map((p, i) => ({ x: x(i), y: y(p.elo) }));
  const line = smooth(points);
  const area = `${line} L${points[points.length - 1].x},${H - pad.b} L${points[0].x},${H - pad.b} Z`;
  const [hover, setHover] = useState<number | null>(null);
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" onMouseLeave={() => setHover(null)}>
      <defs>
        <linearGradient id="elo-line" x1="0" x2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#5eead4" />
        </linearGradient>
        <linearGradient id="elo-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5eead4" stopOpacity="0.28" />
          <stop offset="1" stopColor="#5eead4" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[800, 1400, 2000].map((e) => (
        <g key={e}>
          <line x1={pad.l} x2={W - pad.r} y1={y(e)} y2={y(e)} className="grid" />
          {!compact && (
            <text x={pad.l - 6} y={y(e) + 3} className="axis" textAnchor="end">
              {e}
            </text>
          )}
        </g>
      ))}
      {TIER_MARKS.map((t) => (
        <text key={t.label} x={W - pad.r - 2} y={y(t.elo) - 4} className="tier-mark" textAnchor="end">
          {t.label}
        </text>
      ))}
      <path d={area} fill="url(#elo-fill)" />
      <path d={line} stroke="url(#elo-line)" strokeWidth="2.5" fill="none" />
      {series.length <= 40 &&
        points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={hover === i ? 5 : 3} className="dot" onMouseEnter={() => setHover(i)} />
        ))}
      <circle cx={last.x} cy={last.y} r="5.5" fill="#5eead4" stroke="#0f172a" strokeWidth="2" />
      {hover !== null && series[hover] && (
        <g transform={`translate(${Math.min(W - 110, Math.max(4, points[hover].x - 50))},${Math.max(2, points[hover].y - 36)})`}>
          <rect width="104" height="28" rx="6" className="tip-bg" />
          <text x="8" y="12" className="tip-t">
            {series[hover].elo} ELO
          </text>
          <text x="8" y="23" className="tip-s">
            {series[hover].reason} · {new Date(series[hover].date).toLocaleDateString()}
          </text>
        </g>
      )}
    </svg>
  );
}

export function EvalGraph({ moves, current, onSelect, height = 120 }: { moves: MoveRecord[]; current?: number | null; onSelect?: (ply: number) => void; height?: number }) {
  const W = 600;
  const H = height;
  const clamp = (cp: number) => Math.max(-1000, Math.min(1000, cp));
  const vals = [0, ...moves.map((m) => clamp(m.evalAfter ?? 0))];
  const x = (i: number) => (i / Math.max(1, vals.length - 1)) * W;
  const y = (cp: number) => H / 2 - (cp / 1000) * (H / 2 - 4);
  const pts = vals.map((v, i) => ({ x: x(i), y: y(v) }));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const area = `${line} L${W},${H / 2} L0,${H / 2} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="eval-graph"
      preserveAspectRatio="none"
      onClick={(e) => {
        if (!onSelect || !moves.length) return;
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const i = Math.round(((e.clientX - r.left) / r.width) * (vals.length - 1));
        onSelect(Math.max(0, Math.min(moves.length - 1, i - 1)));
      }}
    >
      <defs>
        <clipPath id="eg-top">
          <rect x="0" y="0" width={W} height={H / 2} />
        </clipPath>
        <clipPath id="eg-bot">
          <rect x="0" y={H / 2} width={W} height={H / 2} />
        </clipPath>
      </defs>
      <rect width={W} height={H} className="eg-bg" />
      <path d={area} className="eg-white" clipPath="url(#eg-top)" />
      <path d={area} className="eg-black" clipPath="url(#eg-bot)" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="eg-mid" />
      <path d={line} className="eg-line" vectorEffect="non-scaling-stroke" />
      {moves.map((m, i) =>
        m.cls && ['blunder', 'mistake', 'brilliant', 'great'].includes(m.cls) ? (
          <circle key={i} cx={x(i + 1)} cy={y(clamp(m.evalAfter ?? 0))} r="4.5" fill={CLASS_META[m.cls].color} stroke="#0f172a" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ) : null,
      )}
      {current !== null && current !== undefined && <line x1={x(current + 1)} x2={x(current + 1)} y1="0" y2={H} className="eg-cursor" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

export function Radar({ data, size = 260 }: { data: { axis: string; value: number }[]; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 42;
  const n = data.length;
  const pt = (i: number, r: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  };
  const poly = data.map((d, i) => pt(i, (d.value / 100) * R)).map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="radar">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={data.map((_, i) => pt(i, R * f)).map((p) => `${p.x},${p.y}`).join(' ')} className="radar-grid" />
      ))}
      {data.map((_, i) => {
        const p = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} className="radar-grid" />;
      })}
      <polygon points={poly} className="radar-area" />
      {data.map((d, i) => {
        const p = pt(i, (d.value / 100) * R);
        return <circle key={i} cx={p.x} cy={p.y} r="3.5" className="radar-dot" />;
      })}
      {data.map((d, i) => {
        const p = pt(i, R + 22);
        return (
          <text key={i} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" className="radar-label">
            <tspan x={p.x} dy="-0.4em">
              {d.axis}
            </tspan>
            <tspan x={p.x} dy="1.2em" className={d.value < 60 ? 'radar-val weak' : 'radar-val'}>
              {d.value}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

export function Sparkline({ values, width = 120, height = 32, color = '#5eead4' }: { values: number[]; width?: number; height?: number; color?: string }) {
  const d = useMemo(() => {
    if (values.length < 2) return '';
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    return values.map((v, i) => `${i ? 'L' : 'M'}${(i / (values.length - 1)) * width},${height - 3 - ((v - lo) / Math.max(1, hi - lo)) * (height - 6)}`).join(' ');
  }, [values, width, height]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      <path d={d} stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
