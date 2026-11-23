import { describe, expect, it } from "vitest";
import { byteLength, day, pct, shares, shortAddress, usd, usdCompact } from "@/lib/format";

describe("format", () => {
  it("writes dollars with two decimals and thousands separators", () => {
    expect(usd(5)).toBe("$5.00");
    expect(usd(1234.5)).toBe("$1,234.50");
    expect(usd(0.004)).toBe("$0.00");
  });

  it("writes pool sizes short", () => {
    expect(usdCompact(1_712_167)).toBe("$1.7M");
    expect(usdCompact(225_626)).toBe("$226K");
    expect(usdCompact(999)).toBe("$999");
  });

  it("always signs a change, with a true minus sign", () => {
    expect(pct(3.271)).toBe("+3.27%");
    expect(pct(-3.271)).toBe("−3.27%");
    expect(pct(0)).toBe("0.00%");
    expect(pct(1.25, 1)).toBe("+1.3%");
  });

  it("gives small share counts more decimals", () => {
    expect(shares(0.03651)).toBe("0.0365");
    expect(shares(2.5)).toBe("2.500");
    expect(shares(123.45)).toBe("123.5");
  });

  it("writes a day in UTC, the same for everyone", () => {
    // 23 Nov 2026 23:30 UTC is already the 24th east of Greenwich; the app still says 23 Nov.
    expect(day(Date.UTC(2026, 10, 23, 23, 30) / 1000)).toBe("23 Nov");
    expect(day(Date.UTC(2026, 0, 1) / 1000)).toBe("1 Jan");
  });

  it("shortens an address", () => {
    expect(shortAddress("0x850EA2229e9Ab1e82C3E1C5D0197EF7E60Ca0e34")).toBe("0x850E…0e34");
  });

  it("counts a caption in bytes, as the contract does", () => {
    expect(byteLength("hello")).toBe(5);
    expect(byteLength("é")).toBe(2);
    expect(byteLength("🚀")).toBe(4);
  });
});
