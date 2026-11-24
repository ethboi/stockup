import type { Metadata } from "next";
import { HomePage } from "@/components/site/HomePage";
import { getSharedFeed } from "@/lib/feed";
import { APP, DESCRIPTION, SITE, TAGLINE, pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "PopChing: watch the clip, buy the stock",
  url: `${SITE}/`,
});

// What the site is, for search engines. Our own words only.
const SITE_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      url: `${SITE}/`,
      name: "PopChing",
      description: DESCRIPTION,
      publisher: { "@id": `${SITE}/#organization` },
    },
    { "@type": "Organization", "@id": `${SITE}/#organization`, name: "PopChing", url: `${SITE}/`, logo: `${APP}/icon.png`, slogan: TAGLINE },
  ],
};

/**
 * The home page. Once hosted it answers at the site's own name (see src/proxy.ts).
 * The clips come with the page, from a feed the host keeps for a minute, so
 * they are there from the first frame rather than popping in once the browser
 * has fetched them. If that read fails, the browser's own fetch fills them in.
 */
export default async function Page() {
  const feed = await getSharedFeed().catch(() => null);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_DATA).replace(/</g, "\\u003c") }}
      />
      <HomePage initial={feed} />
    </>
  );
}
