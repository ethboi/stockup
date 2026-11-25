import { NextResponse, type NextRequest } from "next/server";
import { APP_URL, SITE_URL, SPLIT } from "@/lib/hosts";

/**
 * One deployment answers on two names (see lib/hosts). On the site's own
 * name "/" is the home page, and any app link opened there is sent on to the
 * app. On the app's name "/" is the feed.
 *
 * With no names set this does nothing: the app is at "/" and the home page
 * at "/home".
 */
/** Pages of the site, besides the home page, that answer on the site's own name. */
const SITE_PAGES = new Set(["/guide"]);

export function proxy(request: NextRequest) {
  if (!SPLIT) return NextResponse.next();

  const host = (request.headers.get("host") ?? "").toLowerCase();
  const site = new URL(SITE_URL).host;
  const app = new URL(APP_URL).host;
  const { pathname, search } = request.nextUrl;

  if (host === site || host === `www.${site}`) {
    if (pathname === "/") return NextResponse.rewrite(new URL("/home", request.url));
    if (pathname === "/home") return NextResponse.redirect(`${SITE_URL}/`);
    if (SITE_PAGES.has(pathname)) return NextResponse.next();
    return NextResponse.redirect(`${APP_URL}${pathname}${search}`);
  }

  if (host === app && pathname === "/home") return NextResponse.redirect(`${SITE_URL}/`);
  if (host === app && SITE_PAGES.has(pathname)) return NextResponse.redirect(`${SITE_URL}${pathname}`);

  return NextResponse.next();
}

export const config = {
  // Pages only. Data, videos and the site's own files answer on either name.
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
