import { Top } from "./Top";
import { NO_INDEX } from "@/lib/seo";

// Drawn in the browser, once the live market is known (see components/Providers).
export const instant = false;

// Example creators for now: kept out of search.
export const metadata = NO_INDEX;

export default function TopPage() {
  return <Top />;
}
