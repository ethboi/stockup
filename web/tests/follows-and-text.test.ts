import { describe, expect, it } from "vitest";
import { followsNow, toggleFollow } from "@/lib/follows";
import { t } from "@/lib/i18n";

describe("follows", () => {
  it("follows and unfollows, whatever the case of the address", () => {
    expect(followsNow()).toEqual([]);
    toggleFollow("0xAbC0000000000000000000000000000000000001");
    expect(followsNow()).toEqual(["0xabc0000000000000000000000000000000000001"]);
    toggleFollow("0xabc0000000000000000000000000000000000002");
    expect(followsNow()).toHaveLength(2);
    toggleFollow("0xABC0000000000000000000000000000000000001");
    expect(followsNow()).toEqual(["0xabc0000000000000000000000000000000000002"]);
  });
});

describe("text", () => {
  it("fills every placeholder it is given", () => {
    expect(t("buyOf", { usd: "$5", ticker: "NVDA" })).toBe("Buy $5 of NVDA");
    expect(t("upOf", { up: 2, n: 3 })).toBe("2 of 3 up");
  });

  it("leaves no placeholder unfilled in the lines the clips use", () => {
    const filled = [
      t("calledAt", { date: "23 Nov", price: "$135.13" }),
      t("sinceShort", { x: "+1.5%" }),
      t("holds", { band: "$100+" }),
      t("bestPick", { ticker: "NVDA", x: "+3.2%" }),
      t("followName", { name: "Aoi" }),
    ];
    for (const line of filled) expect(line).not.toMatch(/\{\w+\}/);
  });
});
