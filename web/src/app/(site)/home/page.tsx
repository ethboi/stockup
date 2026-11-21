import type { Metadata } from "next";
import { HomePage } from "@/components/site/HomePage";

export const metadata: Metadata = {
  title: "Stock Up: watch the clip, buy the stock",
};

/** The home page. Once hosted it answers at the site's own name (see src/proxy.ts). */
export default function Page() {
  return <HomePage />;
}
