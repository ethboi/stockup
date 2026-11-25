import type { MetadataRoute } from "next";
import { APP, SITE } from "@/lib/seo";

/** The home page and the feed. Stock, clip and creator screens are drawn in the browser and carry no page of their own yet. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/guide`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${APP}/`, changeFrequency: "daily", priority: 0.9 },
  ];
}
