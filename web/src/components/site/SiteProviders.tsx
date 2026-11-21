"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { LangProvider } from "@/lib/i18n";

/**
 * What the home page needs: the visitor's language and the live feed, for
 * the clip in the phone. No wallet. Unlike the app, the page is written out
 * on the server in English, so it reads before any script has run.
 */
export function SiteProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, refetchOnWindowFocus: false } } }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LangProvider>{children}</LangProvider>
    </QueryClientProvider>
  );
}
