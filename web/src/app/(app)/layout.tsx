import type { ReactNode } from "react";
import { connection } from "next/server";
import { Suspense } from "react";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";

/**
 * Draws nothing. It tells Next that pages here may wait for the request: the
 * clip and creator pages read their titles from the chain when a link is
 * opened (generateMetadata in c/[id] and u/[address]). It has to sit here,
 * because Providers draws the pages themselves only in the browser. The frame
 * around them is still prerendered.
 */
async function AtRequest() {
  await connection();
  return null;
}

/** The app: every screen sits in the phone-width frame, with a wallet to hand. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Providers>
        <Shell>{children}</Shell>
      </Providers>
      <Suspense>
        <AtRequest />
      </Suspense>
    </>
  );
}
