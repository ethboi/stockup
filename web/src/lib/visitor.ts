/**
 * Who is asking, as far as limits go, and simple limits on how often.
 *
 * The limits live in this server instance's memory: a busy site runs several
 * instances, and a fresh one starts empty, so they slow abuse down rather
 * than stop it outright.
 */

/**
 * The visitor's IP address, or for IPv6 their /64 network: one person usually
 * holds a whole /64, so counting single addresses there would count nothing.
 * On Vercel the edge sets x-forwarded-for itself; a visitor cannot.
 */
export function visitorOf(headers: Headers): string {
  const raw =
    headers.get("x-vercel-forwarded-for") || headers.get("x-real-ip") || headers.get("x-forwarded-for");
  const ip = raw?.split(",")[0].trim() || "unknown";
  if (!ip.includes(":")) return ip;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];

  const [head, tail = ""] = ip.toLowerCase().split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const groups = [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

type Hits = Map<string, number[]>;
const store = globalThis as unknown as { __popchingLimits?: Map<string, Hits> };

/**
 * True, and counted, if `key` has asked fewer than `max` times in the last
 * `windowMs` in this `bucket`. False, and not counted, otherwise.
 */
export function allow(bucket: string, key: string, max: number, windowMs: number): boolean {
  const buckets: Map<string, Hits> = (store.__popchingLimits ??= new Map());
  let hits: Hits | undefined = buckets.get(bucket);
  if (!hits) buckets.set(bucket, (hits = new Map()));

  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);

  // Forget visitors who have gone quiet, so the map does not grow for ever.
  if (hits.size > 5_000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
