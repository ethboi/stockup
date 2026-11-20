import { Suspense } from "react";
import { CallClip } from "./CallClip";

/** A creator's link: the feed, opened on their call. */
export default function CallPage() {
  return (
    <Suspense>
      <CallClip />
    </Suspense>
  );
}
