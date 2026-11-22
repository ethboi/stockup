import { Suspense } from "react";
import { CallClip } from "./CallClip";
import { NO_INDEX } from "@/lib/seo";

// The screens are drawn in the browser, once the visitor's wallet, language
// and the live market are known (see components/Providers). The server sends
// only an empty frame, so there is nothing here for Next to check ahead of a
// navigation.
export const instant = false;

// A visitor's own screen, or an example for now: kept out of search.
export const metadata = NO_INDEX;

/** A creator's link: the feed, opened on their call. */
export default function CallPage() {
  return (
    <Suspense>
      <CallClip />
    </Suspense>
  );
}
