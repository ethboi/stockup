import type { Candle } from "@/lib/types";

const W = 100;
const H = 40;

/** Closing prices for the last few days, thinned to a line a phone can draw. */
function closes(candles: Candle[], days: number, max: number): number[] {
  const last = candles[candles.length - 1]?.[0] ?? 0;
  const recent = candles.filter((c) => c[0] >= last - days * 86400).map((c) => c[4]);
  if (recent.length <= max) return recent;
  const step = recent.length / max;
  return Array.from({ length: max }, (_, i) => recent[Math.min(recent.length - 1, Math.round((i + 1) * step) - 1)]);
}

function path(values: number[]): { line: string; fill: string } | null {
  if (values.length < 2) return null;
  const hi = Math.max(...values);
  const lo = Math.min(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = 3 + (1 - (v - lo) / span) * (H - 6);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = `M${pts.join("L")}`;
  return { line, fill: `${line}L${W},${H}L0,${H}Z` };
}

/** The last five days as a bare line, for beside a price. */
export function Spark({ candles }: { candles: Candle[] | undefined }) {
  const drawn = candles?.length ? path(closes(candles, 5, 40)) : null;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {drawn && <path className="chart-line" d={drawn.line} />}
    </svg>
  );
}

/** The last five days as a line over a soft fill. The line draws itself in. */
export function Area({ candles }: { candles: Candle[] | undefined }) {
  const drawn = candles?.length ? path(closes(candles, 5, 72)) : null;
  return (
    <svg className="board-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {drawn && (
        <>
          <path className="chart-fill" d={drawn.fill} />
          <path className="chart-line" d={drawn.line} pathLength={1} />
        </>
      )}
    </svg>
  );
}
