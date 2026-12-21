import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { TrendPoint } from '../lib/types';
import { dayLabel } from '../lib/format';

type Point = [number, number];

function smoothPath(points: Point[]): string {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let path = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return path;
}

const SERIES = [
  { key: 'requests' as const, label: 'Requests', color: '#C8F169' },
  { key: 'offers' as const, label: 'Proposals', color: '#8FC7FF' },
  { key: 'users' as const, label: 'New users', color: '#FFC857' },
];

const W = 720;
const H = 200;
const PAD = { top: 14, right: 8, bottom: 10, left: 8 };

export function MarketChart({ trends }: { trends: TrendPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);

  const { series, maxValue, total } = useMemo(() => {
    const max = Math.max(1, ...trends.flatMap((point) => [point.requests, point.offers, point.users]));
    const niceMax = max <= 4 ? Math.max(4, max) : Math.ceil(max / 2) * 2;
    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const built = SERIES.map((item) => {
      const points: Point[] = trends.map((point, index) => {
        const x = PAD.left + (trends.length <= 1 ? 0.5 : index / (trends.length - 1)) * plotW;
        const y = PAD.top + (1 - point[item.key] / niceMax) * plotH;
        return [x, y];
      });
      return { ...item, points, path: smoothPath(points) };
    });
    const sum = trends.reduce((acc, point) => acc + point.requests + point.offers + point.users, 0);
    return { series: built, maxValue: niceMax, total: sum };
  }, [trends]);

  const baseY = H - PAD.bottom;

  const handlePointer = (clientX: number) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || trends.length === 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const index = Math.round(ratio * (trends.length - 1));
    setHover(index);
  };

  const activeIndex = hover !== null && hover < trends.length ? hover : null;
  const active = activeIndex !== null ? trends[activeIndex] : null;
  const activeX = activeIndex !== null && trends.length > 1 ? (activeIndex / (trends.length - 1)) * 100 : 0;
  const tooltipLeft = Math.min(82, Math.max(18, activeX));

  const yTicks = [maxValue, Math.round(maxValue / 2), 0];
  const xTickIndices = useMemo(() => {
    if (!trends.length) return [];
    if (trends.length <= 5) return trends.map((_, index) => index);
    return [0, 3, 6, 9, trends.length - 1].filter((value, index, array) => value < trends.length && array.indexOf(value) === index);
  }, [trends]);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {SERIES.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-2 text-[11.5px] font-bold text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </span>
          ))}
        </div>
        <span className="rounded-[5px] border border-line px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint">
          14-day window
        </span>
      </div>

      <div className="relative mt-5 pl-7 select-none">
        {yTicks.map((tick, index) => (
          <span
            key={`${tick}-${index}`}
            className="num pointer-events-none absolute left-0 w-6 text-right text-[10px] font-bold text-faint"
            style={{ top: `${PAD.top + (index / (yTicks.length - 1)) * (H - PAD.top - PAD.bottom)}px`, transform: 'translateY(-50%)' }}
          >
            {tick}
          </span>
        ))}

        <div
          ref={plotRef}
          className="relative h-[200px] cursor-crosshair touch-pan-y"
          onPointerMove={(event) => handlePointer(event.clientX)}
          onPointerDown={(event) => handlePointer(event.clientX)}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label="Line chart of requests, proposals and new users over the last 14 days"
        >
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="requestsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C8F169" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#C8F169" stopOpacity="0" />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((ratio) => {
              const y = PAD.top + ratio * (H - PAD.top - PAD.bottom);
              return (
                <line key={ratio} x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray={ratio === 1 ? undefined : '3 5'} />
              );
            })}

            {series.map((item) => (
              <g key={item.key}>
                {item.key === 'requests' && trends.length > 0 ? (
                  <path
                    d={`${item.path} L ${item.points[item.points.length - 1][0]} ${baseY} L ${item.points[0][0]} ${baseY} Z`}
                    fill="url(#requestsFill)"
                  />
                ) : null}
                <motion.path
                  d={item.path}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={item.key === 'requests' ? 2.4 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
              </g>
            ))}
          </svg>

          {total === 0 ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="rounded-full border border-line bg-surface/90 px-3 py-1.5 text-[11.5px] font-bold text-muted backdrop-blur">
                Activity will appear as requests and proposals arrive.
              </span>
            </div>
          ) : null}

          {activeIndex !== null && active ? (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-strong"
                style={{ left: `${activeX}%` }}
                aria-hidden="true"
              />
              {series.map((item) => {
                const point = item.points[activeIndex];
                if (!point) return null;
                return (
                  <span
                    key={item.key}
                    className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                    style={{
                      left: `${(point[0] / W) * 100}%`,
                      top: `${(point[1] / H) * 100}%`,
                      background: '#07100c',
                      borderColor: item.color,
                      boxShadow: `0 0 0 3px ${item.color}22`,
                    }}
                    aria-hidden="true"
                  />
                );
              })}
              <div
                className="pointer-events-none absolute top-1 z-10 w-[164px] -translate-x-1/2 rounded-[8px] border p-3 shadow-[var(--shadow-lift)]"
                style={{
                  left: `${tooltipLeft}%`,
                  background: 'var(--tooltip-bg)',
                  borderColor: 'var(--tooltip-line)',
                  color: '#f7f5ed',
                }}
              >
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/50">{dayLabel(active.date)}</p>
                <div className="mt-2 space-y-1.5">
                  {SERIES.map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 text-[11.5px] font-bold">
                      <span className="inline-flex items-center gap-1.5 text-white/65">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: item.color }} />
                        {item.label}
                      </span>
                      <span className="num text-white">{active[item.key]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-2 flex justify-between pl-0 text-[10px] font-bold text-faint" aria-hidden="true">
          {xTickIndices.map((index) => (
            <span key={index} className={index === 0 ? '' : index === trends.length - 1 ? 'text-right' : 'hidden sm:inline'}>
              {dayLabel(trends[index].date)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MiniSparkline({ values, color = '#C8F169' }: { values: number[]; color?: string }) {
  const path = useMemo(() => {
    if (!values.length) return '';
    const max = Math.max(1, ...values);
    const width = 140;
    const height = 40;
    const points: Point[] = values.map((value, index) => [
      2 + (index / Math.max(1, values.length - 1)) * (width - 4),
      3 + (1 - value / max) * (height - 6),
    ]);
    return smoothPath(points);
  }, [values]);

  return (
    <svg viewBox="0 0 140 40" preserveAspectRatio="none" className="h-10 w-full" aria-hidden="true">
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity="0.85" />
    </svg>
  );
}

export function Meter({
  label,
  value,
  detail,
  color = '#C8F169',
}: {
  label: string;
  value: number;
  detail: string;
  color?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12px] font-bold text-fg">{label}</span>
        <span className="num text-[12px] font-extrabold text-fg">{Math.round(clamped)}%</span>
      </div>
      <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-[var(--hover)]">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <p className="mt-1.5 text-[11px] font-medium text-faint">{detail}</p>
    </div>
  );
}
