import type { CallView, StockView } from "./types";

/**
 * How a call has done: from the price when it was posted to the price now,
 * or, once the creator sold, to the price when they did. Null when the
 * charts do not reach back to the day it was posted.
 */
export function moveOf(call: CallView, stock: StockView | undefined): number | null {
  if (!call.calledPrice || !stock) return null;
  const end = call.open ? stock.price : (call.closedPrice ?? stock.price);
  return ((end - call.calledPrice) / call.calledPrice) * 100;
}

export type CreatorRecord = {
  creator: `0x${string}`;
  calls: CallView[];
  /** Calls still open, which the creator still holds. */
  holding: number;
  /** Wallets that bought through any of their calls. */
  buyers: number;
  /** Calls whose move is known, and how many of those went up. */
  counted: number;
  up: number;
  /** Average move across the calls that can be counted, or null if none can. */
  average: number | null;
  best: { call: CallView; move: number } | null;
};

/** Every creator's record, from their calls. */
export function records(calls: CallView[], stocks: StockView[]): CreatorRecord[] {
  const byTicker = new Map(stocks.map((s) => [s.ticker, s]));
  const by = new Map<string, CallView[]>();
  for (const c of calls) by.set(c.creator, [...(by.get(c.creator) ?? []), c]);

  return [...by.entries()].map(([creator, theirs]) => {
    const moves = theirs
      .map((call) => ({ call, move: moveOf(call, byTicker.get(call.ticker)) }))
      .filter((m): m is { call: CallView; move: number } => m.move !== null);
    return {
      creator: creator as `0x${string}`,
      calls: theirs,
      holding: theirs.filter((c) => c.open).length,
      buyers: theirs[0]?.creatorBuyers ?? 0,
      counted: moves.length,
      up: moves.filter((m) => m.move > 0).length,
      average: moves.length ? moves.reduce((sum, m) => sum + m.move, 0) / moves.length : null,
      best: moves.reduce<{ call: CallView; move: number } | null>((b, m) => (!b || m.move > b.move ? m : b), null),
    };
  });
}

/** Best average first; a creator with nothing countable yet goes last. */
export function ranked(list: CreatorRecord[]): CreatorRecord[] {
  return [...list].sort((a, b) => (b.average ?? -Infinity) - (a.average ?? -Infinity) || b.buyers - a.buyers);
}
