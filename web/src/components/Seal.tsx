import { useId, useMemo } from "react";

/** A small seeded random source, so a seal looks the same on every render. */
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
 * A hanko: the round red seal that stands in for a signature in Japan. Here
 * it is a creator's mark, and it only appears on a call while they hold the
 * stock. Four characters sit in a two-by-two grid read from the top right,
 * fewer are stacked. The ink is roughened so no two edges are quite clean.
 */
export function Seal({ text, className = "seal" }: { text: string; className?: string }) {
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
    return Array.from({ length: 12 }, () => ({ x: 10 + rand() * 80, y: 10 + rand() * 80, r: 0.5 + rand() * 1.1 }));
  }, [text]);

  return (
    <svg className={className} viewBox="0 0 100 100" role="img" aria-label={text}>
      <defs>
        <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed={text.length + 3} result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="2" />
        </filter>
        <mask id={`${id}-m`}>
          <rect width="100" height="100" fill="#fff" />
          {specks.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#000" />
          ))}
        </mask>
      </defs>
      <g filter={`url(#${id})`} mask={`url(#${id}-m)`}>
        <circle cx="50" cy="50" r="44.5" fill="none" stroke="currentColor" strokeWidth="5.5" />
        {chars.map((ch, i) => (
          <text
            key={i}
            x={places[i].x}
            y={places[i].y}
            fontSize={places[i].size}
            fontWeight="800"
            fontFamily="var(--font-seal), serif"
            fill="currentColor"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {ch}
          </text>
        ))}
      </g>
    </svg>
  );
}
