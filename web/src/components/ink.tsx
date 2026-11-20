import { useId, useMemo } from "react";
import type { Candle } from "@/lib/types";

/** A small seeded random source, so a drawing is the same on every render. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Speed lines: thin wedges racing in from the panel's edges towards a point,
 * stopping short to leave the middle clear for the stock's name.
 */
export function SpeedLines({ seed }: { seed: string }) {
  const wedges = useMemo(() => {
    const rand = seeded(seed);
    const fx = 58;
    const fy = 30;
    const out: string[] = [];
    const count = 84;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.05;
      const width = 0.006 + rand() * 0.016;
      const inner = 23 + rand() * 20;
      const outer = 140;
      const p = (a: number, r: number) => `${(fx + Math.cos(a) * r * 1.5).toFixed(1)},${(fy + Math.sin(a) * r).toFixed(1)}`;
      out.push(`M${p(angle - width, outer)}L${p(angle + width, outer)}L${p(angle, inner)}Z`);
    }
    return out.join("");
  }, [seed]);

  return (
    <svg className="speed" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      <path d={wedges} fill="var(--ink)" />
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
 * Candlesticks drawn as ink strokes: red bodies for rises, indigo for falls.
 * `progress` (0 to 1) inks them in from the left. `markAt` draws a flagged
 * line at the moment a call was posted.
 */
export function Candles({
  candles,
  progress,
  markAt,
  markLabel,
}: {
  candles: Candle[];
  progress: number;
  markAt?: number;
  markLabel?: string;
}) {
  const clip = useId();
  const W = 300;
  const H = 130;

  const drawn = useMemo(() => {
    // Show the last five days, or enough to include the call's stamp.
    const last = candles[candles.length - 1]?.[0] ?? 0;
    let from = last - 5 * 86400;
    if (markAt) from = Math.min(from, markAt - 12 * 3600);
    const bars = fold(
      candles.filter((c) => c[0] >= from),
      46,
    );
    if (bars.length === 0) return null;

    const hi = Math.max(...bars.map((c) => c[2]));
    const lo = Math.min(...bars.map((c) => c[3]));
    const span = hi - lo || 1;
    const y = (v: number) => 6 + (1 - (v - lo) / span) * (H - 12);
    const step = W / bars.length;
    const rand = seeded(String(bars[0][0]));

    let markX: number | null = null;
    if (markAt && markAt >= bars[0][0]) {
      const index = bars.findLastIndex((c) => c[0] <= markAt);
      markX = (Math.max(0, index) + 0.5) * step;
    }

    return {
      markX,
      bars: bars.map((c, i) => {
        const up = c[4] >= c[1];
        const cx = (i + 0.5) * step;
        const top = y(Math.max(c[1], c[4]));
        const bottom = y(Math.min(c[1], c[4]));
        return {
          key: c[0],
          up,
          cx,
          wickTop: y(c[2]),
          wickBottom: y(c[3]),
          top,
          height: Math.max(1.6, bottom - top),
          width: step * 0.62,
          tilt: (rand() - 0.5) * 3.2, // a hand never draws two bars alike
        };
      }),
    };
  }, [candles, markAt]);

  if (!drawn) return null;

  return (
    <svg className="candles" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <rect x="0" y="-20" width={W * progress} height={H + 40} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {drawn.bars.map((b) => (
          <g key={b.key} transform={`rotate(${b.tilt.toFixed(2)} ${b.cx.toFixed(1)} ${(b.top + b.height / 2).toFixed(1)})`}>
            <line
              x1={b.cx}
              x2={b.cx}
              y1={b.wickTop}
              y2={b.wickBottom}
              stroke="var(--ink)"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x={b.cx - b.width / 2}
              y={b.top}
              width={b.width}
              height={b.height}
              fill={b.up ? "var(--shu)" : "var(--ai)"}
              stroke="var(--ink)"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
        {drawn.markX !== null && (
          <g>
            <line
              x1={drawn.markX}
              x2={drawn.markX}
              y1={-6}
              y2={H + 4}
              stroke="var(--ink)"
              strokeWidth="2"
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
            <path d={`M${drawn.markX} -6 l9 5 l-9 5z`} fill="var(--ink)" />
            {markLabel && (
              <text
                x={drawn.markX + (drawn.markX > W * 0.7 ? -5 : 12)}
                y={2}
                textAnchor={drawn.markX > W * 0.7 ? "end" : "start"}
                fontSize="9"
                fontWeight="900"
                fill="var(--ink)"
                stroke="var(--paper)"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {markLabel}
              </text>
            )}
          </g>
        )}
      </g>
    </svg>
  );
}

/**
 * A hanko: the round red seal that stands in for a signature. Four
 * characters sit in a two-by-two grid read from the top right, fewer are
 * stacked. The ink is roughened so no two edges are quite clean.
 */
export function Seal({ text, on = true, className = "seal" }: { text: string; on?: boolean; className?: string }) {
  const id = useId();
  const chars = [...text].slice(0, 4);

  const places: { x: number; y: number; size: number }[] =
    chars.length <= 1
      ? [{ x: 50, y: 50, size: 46 }]
      : chars.length === 2
        ? [
            { x: 50, y: 33, size: 31 },
            { x: 50, y: 67, size: 31 },
          ]
        : [
            { x: 66, y: 35, size: 26 },
            { x: 66, y: 66, size: 26 },
            { x: 34, y: 35, size: 26 },
            { x: 34, y: 66, size: 26 },
          ];

  const specks = useMemo(() => {
    const rand = seeded(text);
    return Array.from({ length: 16 }, () => ({ x: 8 + rand() * 84, y: 8 + rand() * 84, r: 0.5 + rand() * 1.3 }));
  }, [text]);

  return (
    <svg className={className} data-on={on} viewBox="0 0 100 100" role="img" aria-label={text}>
      <defs>
        <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={text.length + 3} result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.6" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        <circle cx="50" cy="50" r="44" fill="none" stroke="var(--shu)" strokeWidth="6.5" />
        {chars.map((ch, i) => (
          <text
            key={i}
            x={places[i].x}
            y={places[i].y}
            fontSize={places[i].size}
            fontFamily="var(--font-display)"
            fill="var(--shu)"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {ch}
          </text>
        ))}
        {specks.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="var(--paper)" />
        ))}
      </g>
    </svg>
  );
}

/** The sound effect a move deserves. Katakana in every language: it is the look. */
export function soundFor(change: number): string {
  if (change >= 5) return "ドドドッ";
  if (change >= 2) return "グンッ";
  if (change >= 0) return "じわ…";
  if (change > -2) return "しーん";
  if (change > -5) return "ガクッ";
  return "ズドーン";
}
