import type { CSSProperties } from "react";

/**
 * Where each coin hangs around the cat: [picture, left %, top %, size px,
 * blur px, delay ms]. Small soft ones are far away, the big soft one is close
 * to the eye, and the sharp ones are level with the cat.
 */
const COINS: [number, number, number, number, number, number][] = [
  [1, 9, 30, 60, 0, 40],
  [2, 88, 24, 74, 0, 0],
  [3, 14, 70, 48, 0, 120],
  [4, 86, 68, 60, 0, 80],
  [6, 40, 6, 32, 1.5, 160],
  [7, 68, 92, 28, 2, 200],
  [5, 2, 92, 104, 5, 60],
  [2, 94, 2, 34, 2.5, 220],
  [3, 26, 14, 24, 2.5, 180],
  [1, 97, 94, 40, 1, 140],
];

/** PopChing: gold coins thrown out from behind the cat, which then hang in the air around it. */
export function Coins() {
  return (
    <div className="coins" aria-hidden="true">
      {COINS.map(([n, left, top, size, blur, delay], i) => (
        <i
          key={i}
          style={
            {
              "--l": `${left}%`,
              "--t": `${top}%`,
              "--s": `${size}px`,
              "--b": `${blur}px`,
              "--d": `${delay}ms`,
              "--img": `url("/brand/coin${n}.webp")`,
            } as CSSProperties
          }
        >
          <b />
        </i>
      ))}
    </div>
  );
}
