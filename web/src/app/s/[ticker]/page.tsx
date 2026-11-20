import { Suspense } from "react";
import { StockClip } from "./StockClip";

/** A link to a stock with no creator: the feed, opened on its automatic clip. */
export default function StockPage() {
  return (
    <Suspense>
      <StockClip />
    </Suspense>
  );
}
