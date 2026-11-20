import type { Lang } from "./i18n";

const MINUS = "−";

export function usd(n: number, digits = 2): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** A pool or volume figure: $1.5M, $230K. */
export function usdCompact(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

/** A change in percent, always signed: +3.27%, −3.27%. */
export function pct(n: number, digits = 2): string {
  const sign = n > 0 ? "+" : n < 0 ? MINUS : "";
  return `${sign}${Math.abs(n).toFixed(digits)}%`;
}

/** A share count with as many decimals as a small buy needs. */
export function shares(n: number): string {
  if (n >= 100) return n.toFixed(1);
  if (n >= 1) return n.toFixed(3);
  return n.toFixed(4);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A day, in UTC so it reads the same for everyone: 3 Nov, 11月3日. */
export function day(unix: number, lang: Lang): string {
  const d = new Date(unix * 1000);
  return lang === "ja"
    ? `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
    : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Bytes a line takes on chain. Japanese characters take three each. */
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
