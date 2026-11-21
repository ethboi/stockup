import { Suspense } from "react";
import { StockClip } from "./StockClip";

// The screens are drawn in the browser, once the visitor's wallet, language
// and the live market are known (see components/Providers). The server sends
// only an empty frame, so there is nothing here for Next to check ahead of a
// navigation.
export const instant = false;

/** A link to a stock with no creator: the feed, opened on its automatic clip. */
export default function StockPage() {
  return (
    <Suspense>
      <StockClip />
    </Suspense>
  );
}
