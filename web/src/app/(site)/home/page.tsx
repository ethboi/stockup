import type { Metadata } from "next";
import { HomePage } from "@/components/site/HomePage";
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

/** The home page. Once hosted it answers at the site's own name (see src/proxy.ts). */
export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_DATA).replace(/</g, "\\u003c") }}
      />
      <HomePage />
    </>
  );
}
