import { describe, expect, it } from "vitest";
import shipped from "@/lib/logos.json";
import { bandOf, hueOf, stockByTicker, STOCKS } from "@/lib/stocks";

describe("stocks", () => {
  it("shows a holding as the band it reaches", () => {
    expect(bandOf(9.99)).toBe(0);
    expect(bandOf(10)).toBe(10);
    expect(bandOf(99)).toBe(10);
    expect(bandOf(100)).toBe(100);
    expect(bandOf(1_500)).toBe(1000);
    expect(bandOf(250_000)).toBe(10000);
  });

  it("finds a stock by ticker in any case", () => {
    expect(stockByTicker("nvda")?.name).toBe("NVIDIA");
    expect(stockByTicker("NOPE")).toBeUndefined();
  });

  it("gives each stock the same colour every time", () => {
    expect(hueOf("NVDA")).toBe(hueOf("nvda"));
    expect(hueOf("NVDA")).toMatch(/^var\(--hue-/);
  });

  it("lists each stock once, with a Base address", () => {
    const tickers = STOCKS.map((s) => s.ticker);
    expect(new Set(tickers).size).toBe(tickers.length);
    for (const s of STOCKS) expect(s.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it("ships a logo address for every stock, from an allowed host", () => {
    for (const s of STOCKS) {
      const url = (shipped as Record<string, string>)[s.ticker];
      expect(url, s.ticker).toBeTruthy();
      expect(new URL(url).host).toBe("coin-images.coingecko.com");
    }
  });
});
