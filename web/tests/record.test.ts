import { describe, expect, it } from "vitest";
import { moveOf, ranked, records } from "@/lib/record";
import type { CallView, StockView } from "@/lib/types";

const stock = (ticker: string, price: number): StockView => ({
  ticker,
  name: ticker,
  token: "0x0000000000000000000000000000000000000001",
  price,
  change: 0,
  pool: 1_000_000,
  volume: 0,
  multiplier: 1,
});

let nextId = 1;
const call = (creator: string, ticker: string, calledPrice: number | null, extra: Partial<CallView> = {}): CallView => ({
  id: nextId++,
  creator: creator as `0x${string}`,
  ticker,
  postedAt: 1_000,
  closedAt: 0,
  video: null,
  line: "",
  buyers: 0,
  creatorBuyers: 0,
  calledPrice,
  closedPrice: null,
  open: true,
  band: 100,
  ...extra,
});

const A = "0xaaaa";
const B = "0xbbbb";
const C = "0xcccc";

describe("moveOf", () => {
  it("measures an open call from its price at posting to the price now", () => {
    expect(moveOf(call(A, "NVDA", 100), stock("NVDA", 110))).toBeCloseTo(10);
    expect(moveOf(call(A, "NVDA", 100), stock("NVDA", 95))).toBeCloseTo(-5);
  });

  it("measures a closed call to the price its creator sold at, not today's", () => {
    const sold = call(A, "NVDA", 100, { open: false, closedAt: 2_000, closedPrice: 80 });
    expect(moveOf(sold, stock("NVDA", 150))).toBeCloseTo(-20);
  });

  it("falls back to today's price when the sale price is not known", () => {
    const sold = call(A, "NVDA", 100, { open: false, closedAt: 2_000, closedPrice: null });
    expect(moveOf(sold, stock("NVDA", 120))).toBeCloseTo(20);
  });

  it("cannot say when the price at posting is unknown or the stock is gone", () => {
    expect(moveOf(call(A, "NVDA", null), stock("NVDA", 120))).toBeNull();
    expect(moveOf(call(A, "NVDA", 100), undefined)).toBeNull();
  });
});

describe("records and ranking", () => {
  const stocks = [stock("NVDA", 110), stock("AAPL", 90), stock("META", 100)];

  it("averages a creator's calls and counts the ones that went up", () => {
    const [r] = records([call(A, "NVDA", 100, { creatorBuyers: 7 }), call(A, "AAPL", 100, { creatorBuyers: 7 })], stocks);
    expect(r.calls).toHaveLength(2);
    expect(r.average).toBeCloseTo(0); // +10% and −10%
    expect(r.counted).toBe(2);
    expect(r.up).toBe(1);
    expect(r.best?.call.ticker).toBe("NVDA");
    expect(r.buyers).toBe(7);
    expect(r.holding).toBe(2);
  });

  it("leaves a creator with nothing countable without an average", () => {
    const [r] = records([call(C, "NVDA", null)], stocks);
    expect(r.average).toBeNull();
    expect(r.best).toBeNull();
    expect(r.counted).toBe(0);
  });

  it("ranks the best average first and the uncountable last", () => {
    const list = records(
      [call(A, "AAPL", 100), call(B, "NVDA", 100), call(C, "META", null)],
      stocks,
    );
    expect(ranked(list).map((r) => r.creator)).toEqual([B, A, C]);
  });

  it("breaks a tie on average by buyers", () => {
    const list = records(
      [call(A, "NVDA", 100, { creatorBuyers: 2 }), call(B, "NVDA", 100, { creatorBuyers: 9 })],
      stocks,
    );
    expect(ranked(list).map((r) => r.creator)).toEqual([B, A]);
  });
});
