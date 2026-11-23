import { Cards } from "./Cards";
import { NO_INDEX } from "@/lib/seo";

// Drawn in the browser, once the live market is known (see components/Providers).
export const instant = false;

// A visitor's own screen: kept out of search.
export const metadata = NO_INDEX;

export default function CardsPage() {
  return <Cards />;
}
