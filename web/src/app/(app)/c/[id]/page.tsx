import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CallClip } from "./CallClip";
import { DESCRIPTION, NO_INDEX } from "@/lib/seo";
import { clipTitle } from "@/og/cards";

// The screens are drawn in the browser, once the visitor's wallet, language
// and the live market are known (see components/Providers). The server sends
// only an empty frame, so there is nothing here for Next to check ahead of a
// navigation.
export const instant = false;

/**
 * A visitor's own screen, or an example for now: kept out of search. A shared
 * link still names the creator, the stock and what they said; the picture is
 * opengraph-image.tsx beside this file.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  // Read when the link is opened; app/(app)/layout.tsx tells Next that is meant.
  await connection();
  const { id } = await params;
  const title = (await clipTitle(Number(id)).catch(() => null)) ?? "PopChing";
  return {
    ...NO_INDEX,
    title: { absolute: title },
    openGraph: { type: "website", siteName: "PopChing", title, description: DESCRIPTION },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION },
  };
}

/** A creator's link: the feed, opened on their call. */
export default function CallPage() {
  return (
    <Suspense>
      <CallClip />
    </Suspense>
  );
}
