import { useId, type CSSProperties } from "react";
import type { Candle } from "@/lib/types";

const DAYS = 5;

function recent(candles: Candle[]): Candle[] {
  const last = candles[candles.length - 1]?.[0] ?? 0;
  return candles.filter((c) => c[0] >= last - DAYS * 86400);
}

type Point = [number, number];

/** Values laid across a box, highest at the top. */
function place(values: number[], w: number, h: number, top: number, bottom: number): Point[] {
  const hi = Math.max(...values);
  const lo = Math.min(...values);
  const span = hi - lo || 1;
  return values.map((v, i) => [(i / (values.length - 1)) * w, top + (1 - (v - lo) / span) * (h - top - bottom)]);
}

/** A line through the points with its corners rounded off. */
function smooth(p: Point[]): string {
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    d += `Q${p[i][0].toFixed(1)},${p[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
  }
  const last = p[p.length - 1];
  return `${d}L${last[0].toFixed(1)},${last[1].toFixed(1)}`;
}

/** Every `step`th value, always keeping the last. */
function thin(values: number[], max: number): number[] {
  const step = Math.max(1, Math.ceil(values.length / max));
  return values.filter((_, i) => i % step === 0 || i === values.length - 1);
}

/** The last five days as a bare line with a dot on now, for beside a price. */
export function Spark({ candles }: { candles: Candle[] | undefined }) {
  const W = 100;
  const H = 40;
  const values = candles?.length ? thin(recent(candles).map((c) => c[4]), 36) : [];
  const points = values.length > 1 ? place(values, W - 5, H, 5, 5) : null;
  const last = points?.[points.length - 1];

  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {points && last && (
        <>
          <path d={smooth(points)} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={last[0]} cy={last[1]} r="3.4" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/**
 * A line in the foil's colours with a soft wash under it. For the one big
 * chart on a page.
 */
export function Area({ values }: { values: number[] }) {
  const id = useId();
  const W = 354;
  const H = 128;
  const kept = thin(values, 60);
  if (kept.length < 2) return <svg className="area" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" />;

  const points = place(kept, W - 8, H, 14, 18);
  const d = smooth(points);
  const last = points[points.length - 1];

  return (
    <svg className="area" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-line`} x1="0" x2="1">
          <stop offset="0" stopColor="#ff7ac4" />
          <stop offset="0.5" stopColor="#5fd3ff" />
          <stop offset="1" stopColor="#8f6bff" />
        </linearGradient>
        <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#b39aff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#9ae8ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d}L${last[0]},${H}L0,${H}Z`} fill={`url(#${id}-fill)`} />
      <path className="area-line" d={d} fill="none" stroke={`url(#${id}-line)`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="area-dot" cx={last[0]} cy={last[1]} r="5" fill="#fff" stroke="#8f6bff" strokeWidth="3" />
    </svg>
  );
}

/** Folds candles together until there are at most `max`, so each stays readable. */
function fold(candles: Candle[], max: number): Candle[] {
  if (candles.length <= max) return candles;
  const size = Math.ceil(candles.length / max);
  const out: Candle[] = [];
  for (let i = 0; i < candles.length; i += size) {
    const group = candles.slice(i, i + size);
    out.push([
      group[0][0],
      group[0][1],
      Math.max(...group.map((c) => c[2])),
      Math.min(...group.map((c) => c[3])),
      group[group.length - 1][4],
    ]);
  }
  return out;
}

/**
 * The last five days as candles: a body from the open to the close of each
 * stretch, a wick to its high and its low. They light up one after another
 * when the clip comes on screen.
 */
export function Candles({ candles }: { candles: Candle[] | undefined }) {
  const W = 340;
  const H = 150;
  const bars = candles?.length ? fold(recent(candles), 34) : [];
  if (bars.length === 0) return <svg className="candles" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" />;

  const hi = Math.max(...bars.map((c) => c[2]));
  const lo = Math.min(...bars.map((c) => c[3]));
  const span = hi - lo || 1;
  const y = (v: number) => 4 + (1 - (v - lo) / span) * (H - 8);
  const step = W / bars.length;
  const width = step * 0.56;
  const lastClose = y(bars[bars.length - 1][4]);

  return (
    <svg className="candles" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <line className="candle-base" x1="0" x2={W} y1={lastClose} y2={lastClose} />
      {bars.map((c, i) => {
        const cx = (i + 0.5) * step;
        const top = y(Math.max(c[1], c[4]));
        const bottom = y(Math.min(c[1], c[4]));
        return (
          <g
            key={c[0]}
            className="candle"
            data-up={c[4] >= c[1]}
            style={{ animationDelay: `${300 + i * 22}ms` } as CSSProperties}
          >
            <line x1={cx} x2={cx} y1={y(c[2])} y2={y(c[3])} />
            <rect x={cx - width / 2} y={top} width={width} height={Math.max(1.8, bottom - top)} rx="1" stroke="none" />
          </g>
        );
      })}
    </svg>
  );
}
