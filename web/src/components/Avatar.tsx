import type { CSSProperties } from "react";
import { faceOf, initialOf, ringOf } from "@/lib/names";

/**
 * A wallet's picture: its initial inside a ring of light, or its face where
 * it has one. The ring's colours come from the wallet, so the same creator
 * looks the same on every screen.
 */
export function Avatar({ address, className }: { address: string; className?: string }) {
  const face = faceOf(address);
  return (
    <span
      className={className ? `ava ${className}` : "ava"}
      style={{ "--ring": ringOf(address) } as CSSProperties}
      aria-hidden="true"
    >
      {face ? (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny picture from the site itself
        <img src={face} alt="" />
      ) : (
        <b>{initialOf(address)}</b>
      )}
    </span>
  );
}
