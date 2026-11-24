import { describe, expect, it } from "vitest";
import { allow, visitorOf } from "../src/lib/visitor";

const from = (ip: string) => new Headers({ "x-forwarded-for": ip });

describe("visitorOf", () => {
  it("keeps an IPv4 address as it is, and takes the first of a list", () => {
    expect(visitorOf(from("203.0.113.7"))).toBe("203.0.113.7");
    expect(visitorOf(from("203.0.113.7, 10.0.0.1"))).toBe("203.0.113.7");
  });

  it("counts a whole IPv6 /64 as one visitor", () => {
    const a = visitorOf(from("2001:db8:abcd:12:1:2:3:4"));
    const b = visitorOf(from("2001:0db8:abcd:0012:ffff::9"));
    expect(a).toBe("2001:db8:abcd:12::/64");
    expect(b).toBe(a);
    expect(visitorOf(from("2001:db8::1"))).toBe("2001:db8:0:0::/64");
    expect(visitorOf(from("2001:db8:abcd:13::1"))).not.toBe(a);
  });

  it("reads an IPv4 address written as IPv6", () => {
    expect(visitorOf(from("::ffff:198.51.100.2"))).toBe("198.51.100.2");
  });

  it("prefers Vercel's own IP headers over x-forwarded-for", () => {
    expect(
      visitorOf(new Headers({ "x-forwarded-for": "1.2.3.4", "x-vercel-forwarded-for": "203.0.113.9" })),
    ).toBe("203.0.113.9");
    expect(visitorOf(new Headers({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "203.0.113.8" }))).toBe("203.0.113.8");
  });

  it("falls back when there is no address", () => {
    expect(visitorOf(new Headers())).toBe("unknown");
  });
});

describe("allow", () => {
  it("lets a visitor through up to the limit, then not, and keeps buckets and visitors apart", () => {
    const bucket = `test-${Math.random()}`;
    expect([1, 2, 3].map(() => allow(bucket, "a", 2, 60_000))).toEqual([true, true, false]);
    expect(allow(bucket, "b", 2, 60_000)).toBe(true);
    expect(allow(`${bucket}-other`, "a", 2, 60_000)).toBe(true);
  });
});
