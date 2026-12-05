'use client';
import { useState } from 'react';
import { cn } from './cn';

/** Tiny trend line under a stat. Decorative: the figure above carries the meaning. */
export function Sparkline({
  values,
  filled = true,
  className,
}: {
  values: number[];
  filled?: boolean;
  className?: string;
}) {
  const w = 160;
  const h = 32;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.map(
    (v, i) =>
      [(i / (values.length - 1)) * w, h - 2 - ((v - min) / (max - min || 1)) * (h - 4)] as const,
  );
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={cn('h-8 w-full', className)}
      aria-hidden
    >
      {filled && <path d={`${line} L${w},${h} L0,${h} Z`} className="fill-brand-accent-subtle" />}
      <path
        d={line}
        fill="none"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        className={filled ? 'stroke-brand-accent' : 'stroke-text-muted'}
      />
    </svg>
  );
}

/** Area chart with month labels and a hover/focus readout. */
export function AreaChart({
  data,
  label,
  unit,
}: {
  data: Array<{ x: string; y: number }>;
  label: string;
  unit: string;
}) {
  const [active, setActive] = useState(data.length - 1);
  const w = 640;
  const h = 220;
  const pad = { l: 32, r: 12, t: 12, b: 28 };
  const max = Math.ceil(Math.max(...data.map((d) => d.y)) / 40) * 40 || 40;
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const pts = data.map((d, i) => [x(i), y(d.y)] as const);
  const line = pts.reduce((acc, [px, py], i) => {
    if (i === 0) return `M${px},${py}`;
    const [qx, qy] = pts[i - 1]!;
    const cx = (qx + px) / 2;
    return `${acc} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, '');
  const ticks = [0, max / 3, (2 * max) / 3, max].map(Math.round);
  const a = data[active]!;
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        role="img"
        aria-label={`${label}. ${data.map((d) => `${d.x} ${d.y}`).join(', ')}`}
        onMouseLeave={() => setActive(data.length - 1)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="stroke-border-subtle" />
            <text
              x={pad.l - 8}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-text-muted text-[11px]"
            >
              {t}
            </text>
          </g>
        ))}
        <path
          d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`}
          className="fill-brand-accent-subtle"
        />
        <path d={line} fill="none" strokeWidth={2} className="stroke-brand-accent" />
        {data.map((d, i) => (
          <g key={d.x}>
            <text x={x(i)} y={h - 8} textAnchor="middle" className="fill-text-muted text-[11px]">
              {d.x}
            </text>
            <rect
              x={x(i) - (w - pad.l - pad.r) / data.length / 2}
              y={pad.t}
              width={(w - pad.l - pad.r) / data.length}
              height={h - pad.t - pad.b}
              fill="transparent"
              onMouseEnter={() => setActive(i)}
            />
          </g>
        ))}
        <circle
          cx={x(active)}
          cy={y(a.y)}
          r={5}
          className="fill-surface-primary stroke-brand-accent"
          strokeWidth={2}
        />
        <g
          transform={`translate(${Math.min(Math.max(x(active), 80), w - 80)}, ${Math.max(y(a.y) - 22, 14)})`}
        >
          <rect x={-70} y={-12} width={140} height={22} rx={6} className="fill-brand-primary" />
          <text
            textAnchor="middle"
            y={3}
            className="fill-white text-[11px] font-medium"
          >{`${a.x} · ${a.y} ${unit}`}</text>
        </g>
      </svg>
    </figure>
  );
}

/** Labelled horizontal bars that share one total (status breakdowns, usage). */
export function ShareBars({
  items,
  total,
  showPercent = true,
}: {
  items: Array<{ label: string; value: number; color: string; display?: string }>;
  total: number;
  showPercent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-2 overflow-hidden rounded-full bg-background-secondary" aria-hidden>
        {items.map((it) => (
          <span
            key={it.label}
            className={it.color}
            style={{ width: `${(it.value / (total || 1)) * 100}%` }}
          />
        ))}
      </div>
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <span>{it.label}</span>
            <span className="text-text-secondary">
              {it.display ??
                `${it.value.toLocaleString('en-NG')}${showPercent ? ` · ${Math.round((it.value / (total || 1)) * 100)}%` : ''}`}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-background-secondary">
            <div
              className={cn('h-full rounded-full', it.color)}
              style={{ width: `${(it.value / (total || 1)) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Segmented meter: n of m filled (data completeness, confidence). */
export function Segments({
  filled,
  of,
  color = 'bg-brand-accent',
}: {
  filled: number;
  of: number;
  color?: string;
}) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: of }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 flex-1 rounded-full',
            i < filled ? color : 'bg-background-secondary',
          )}
        />
      ))}
    </div>
  );
}
