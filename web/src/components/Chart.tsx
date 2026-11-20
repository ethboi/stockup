import type { CSSProperties } from "react";
import type { Candle } from "@/lib/types";

const DAYS = 5;

function recent(candles: Candle[]): Candle[] {
  const last = candles[candles.length - 1]?.[0] ?? 0;
  return candles.filter((c) => c[0] >= last - DAYS * 86400);
}

/** The last five days as a bare line, for beside a price. */
export function Spark({ candles }: { candles: Candle[] | undefined }) {
  const W = 100;
  const H = 40;
  let d = "";

  if (candles?.length) {
    const all = recent(candles).map((c) => c[4]);
    const step = Math.max(1, Math.ceil(all.length / 36));
    const values = all.filter((_, i) => i % step === 0 || i === all.length - 1);
    if (values.length > 1) {
      const hi = Math.max(...values);
      const lo = Math.min(...values);
      const span = hi - lo || 1;
      d =
        "M" +
        values
          .map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(3 + (1 - (v - lo) / span) * (H - 6)).toFixed(1)}`)
          .join("L");
    }
  }

  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {d && (
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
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
 * stretch, a wick to its high and its low. They stand up one after another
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
