import type { Metadata } from "next";
import { APP_URL, SITE_URL } from "./hosts";

/** Where the home page and the app are reached from outside. One address when developing. */
export const SITE = SITE_URL || "http://localhost:3041";
export const APP = APP_URL || SITE;

export const TAGLINE = "Watch the clip, buy the stock";
export const DESCRIPTION =
  "Short videos about stocks, from people who hold what they talk about. Buy $5 of the stock on Base through their link.";

const SHARE = { url: `${APP}/opengraph-image`, width: 1200, height: 630, alt: `PopChing: ${TAGLINE.toLowerCase()}` };

/**
 * Title, description, the page's one true address and what a shared link shows.
 * The share picture is the site's own (src/app/opengraph-image.tsx).
 */
export function pageMeta({
  title,
  description = DESCRIPTION,
  url,
}: {
  title: string;
  description?: string;
  url: string;
}): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // A page that sets these replaces the layout's, share picture included, so it is named again.
    openGraph: { type: "website", siteName: "PopChing", title, description, url, images: [SHARE] },
    twitter: { card: "summary_large_image", title, description, images: [`${APP}/twitter-image`] },
  };
}

/** For screens that are a visitor's own, or an example: links work, search engines pass. */
export const NO_INDEX: Metadata = { robots: { index: false, follow: true } };
