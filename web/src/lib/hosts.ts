/**
 * Where the two halves of PopChing live once it is hosted: the home page on
 * the site's own name and the app on "app." in front of it.
 *
 *   NEXT_PUBLIC_SITE_URL=https://example.com
 *   NEXT_PUBLIC_APP_URL=https://app.example.com
 *
 * With neither set, as when developing, one address serves both: the app at
 * "/" and the home page at "/home". See also src/proxy.ts.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

/** True when the home page and the app have an address each. */
export const SPLIT = SITE_URL !== "" && APP_URL !== "";

/** A link into the app, from anywhere. */
export const appLink = (path = "/") => (SPLIT ? `${APP_URL}${path}` : path);

/** A link to the home page, from anywhere. */
export const homeLink = SPLIT ? `${SITE_URL}/` : "/home";
