import type { CSSProperties } from "react";
import { initialOf, ringOf } from "@/lib/names";

/**
 * A wallet's picture: its initial inside a ring of light. The ring's colours
 * come from the wallet, so the same creator looks the same on every screen.
 */
export function Avatar({ address, className }: { address: string; className?: string }) {
  return (
    <span
      className={className ? `ava ${className}` : "ava"}
      style={{ "--ring": ringOf(address) } as CSSProperties}
      aria-hidden="true"
    >
      <b>{initialOf(address)}</b>
    </span>
  );
}
