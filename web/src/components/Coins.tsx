import type { CSSProperties } from "react";

/** Where each coin flies to, how big it is and when it leaves: [x, y, size, delay ms]. */
const FLIGHTS: [number, number, number, number][] = [
  [-128, -104, 30, 0],
  [-84, -150, 38, 40],
  [-34, -186, 26, 90],
  [8, -164, 44, 20],
  [52, -190, 30, 110],
  [96, -146, 36, 60],
  [134, -102, 28, 10],
  [-150, -58, 22, 130],
  [152, -64, 24, 150],
  [-58, -112, 20, 170],
  [70, -106, 22, 200],
  [0, -124, 18, 230],
];

/**
 * Ka-ching: a handful of coins thrown up from the top of the receipt. Each is
 * a coin with a hole through it, turning as it flies.
 */
export function Coins() {
  return (
    <div className="coins" aria-hidden="true">
      {FLIGHTS.map(([x, y, size, delay], i) => (
        <i key={i} style={{ "--x": `${x}px`, "--y": `${y}px`, "--s": `${size}px`, "--d": `${delay}ms` } as CSSProperties}>
          <svg viewBox="-20 -20 40 40">
            <circle r="20" fill="#f5b93a" />
            <circle r="15.5" fill="none" stroke="#c9861a" strokeWidth="2" />
            <circle r="5" fill="#c9861a" />
            <ellipse cx="-7" cy="-9" rx="4" ry="1.8" fill="#fff" opacity="0.7" transform="rotate(-30 -7 -9)" />
          </svg>
        </i>
      ))}
    </div>
  );
}
