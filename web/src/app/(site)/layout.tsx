import type { ReactNode } from "react";
import { SiteProviders } from "@/components/site/SiteProviders";
import "./site.css";

/** The home page: an ordinary page that scrolls, outside the app's phone frame. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteProviders>{children}</SiteProviders>;
}
