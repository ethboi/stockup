import { describe, expect, it } from "vitest";
import { checkScript, saysLinkCloses, withLinkRule } from "../src/lib/studio/scripts";

describe("the link rule in scripts", () => {
  it("knows the ways Claude says it", () => {
    for (const s of [
      "If I sell, this link stops working.",
      "My link only works until I sell. The link closes then.",
      "If I sell, this link shuts.",
      "The second I sell, the clip stops selling.",
      "Sell and the link is off.",
    ])
      expect(saysLinkCloses(s), s).toBe(true);
  });

  it("adds it when it is missing, once", () => {
    const s = "Okay, confession. I own NVIDIA. Not advice, just my feelings.";
    expect(withLinkRule(s)).toBe(`${s} If I sell, this link stops working.`);
    expect(withLinkRule(withLinkRule(s))).toBe(withLinkRule(s));
    expect(withLinkRule("I hold it")).toBe("I hold it. If I sell, this link stops working.");
  });

  it("refuses promises of returns", () => {
    expect(checkScript("This is guaranteed to go up.")).not.toBeNull();
    expect(checkScript("I hold NVIDIA. If I sell, this link stops working.")).toBeNull();
  });
});
