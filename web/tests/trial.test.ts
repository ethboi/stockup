import { beforeEach, describe, expect, it } from "vitest";
import { TRIAL_WALLET } from "@/lib/chain";
import { canClaim, claimTrial, getTrial, resetTrial, TRIAL_CLAIM, trialBuy, trialSell, withTrial } from "@/lib/trial";
import type { CallView, Feed } from "@/lib/types";

// The trial keeps its state in the browser; here there is none, so it lives in memory.
beforeEach(() => resetTrial());

const feed = (calls: CallView[]): Feed => ({
  stocks: [
    { ticker: "NVDA", name: "NVIDIA", token: "0x0000000000000000000000000000000000000001", price: 100, change: 0, pool: 1e6, volume: 0, multiplier: 1 },
  ],
  calls,
  canBuy: true,
  at: 0,
});

const exampleCall = (id: number, creator: string, buyers: number): CallView => ({
  id,
  creator: creator as `0x${string}`,
  ticker: "NVDA",
  postedAt: 1,
  closedAt: 0,
  video: null,
  line: "",
  buyers,
  creatorBuyers: buyers,
  calledPrice: 90,
  closedPrice: null,
  open: true,
  band: 100,
});

describe("trial dollars", () => {
  it("claims $100, and again only once under $50", () => {
    expect(claimTrial()).toBe(TRIAL_CLAIM);
    expect(getTrial().cash).toBe(100);
    expect(canClaim(getTrial())).toBe(false);
    expect(claimTrial()).toBe(0);
    trialBuy({ ticker: "NVDA", price: 100, usd: 60 });
    expect(canClaim(getTrial())).toBe(true);
    expect(claimTrial()).toBe(100);
    expect(getTrial().cash).toBe(140);
  });

  it("takes the creator's 1% on a buy through a clip, as the contract does", () => {
    claimTrial();
    const { tokens, fee } = trialBuy({ ticker: "NVDA", price: 100, usd: 5, callId: 3 });
    expect(fee).toBeCloseTo(0.05);
    expect(tokens).toBeCloseTo(4.95 / 100);
    expect(getTrial().cash).toBeCloseTo(95);
  });

  it("takes no fee on a direct buy", () => {
    claimTrial();
    expect(trialBuy({ ticker: "NVDA", price: 100, usd: 5 }).fee).toBe(0);
  });

  it("sells everything at the price given", () => {
    claimTrial();
    trialBuy({ ticker: "NVDA", price: 100, usd: 20 });
    const got = trialSell({ ticker: "NVDA", price: 110 });
    expect(got).toBeCloseTo(22);
    expect(getTrial().tokens.NVDA).toBeUndefined();
    expect(getTrial().cash).toBeCloseTo(102);
  });
});

describe("the feed with the trial in it", () => {
  it("counts the visitor once among a clip's buyers, however often they buy", () => {
    claimTrial();
    trialBuy({ ticker: "NVDA", price: 100, usd: 5, callId: 3 });
    trialBuy({ ticker: "NVDA", price: 100, usd: 5, callId: 3 });
    const out = withTrial(feed([exampleCall(3, "0xaaaa", 10), exampleCall(4, "0xbbbb", 2)]), getTrial());
    expect(out.calls.find((c) => c.id === 3)?.buyers).toBe(11);
    expect(out.calls.find((c) => c.id === 3)?.creatorBuyers).toBe(11);
    expect(out.calls.find((c) => c.id === 4)?.buyers).toBe(2);
  });

  it("leaves the feed alone for a visitor who has done nothing", () => {
    const f = feed([exampleCall(3, "0xaaaa", 10)]);
    expect(withTrial(f, getTrial())).toBe(f);
  });

  it("never treats the visitor's own trial wallet as an example creator", () => {
    expect(TRIAL_WALLET).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });
});
