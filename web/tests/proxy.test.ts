import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";

// The live split: the home page on one name, the app on another.
let proxy: (req: NextRequest) => Response;
beforeAll(async () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://popching.com";
  process.env.NEXT_PUBLIC_APP_URL = "https://app.popching.com";
  proxy = (await import("@/proxy")).proxy as unknown as (req: NextRequest) => Response;
});

const visit = (url: string) => {
  const u = new URL(url);
  return proxy(new NextRequest(url, { headers: { host: u.host } }));
};

describe("the two names", () => {
  it("shows the home page at the site's root", () => {
    const res = visit("https://popching.com/");
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://popching.com/home");
  });

  it("sends an app link opened on the site's name to the app, query and all", () => {
    const res = visit("https://popching.com/c/3?still=1");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://app.popching.com/c/3?still=1");
  });

  it("sends /home on either name to the site's root", () => {
    expect(visit("https://popching.com/home").headers.get("location")).toBe("https://popching.com/");
    expect(visit("https://app.popching.com/home").headers.get("location")).toBe("https://popching.com/");
  });

  it("leaves the app's own pages alone", () => {
    const res = visit("https://app.popching.com/top");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });
});
