"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { useMounted } from "@/lib/hooks";
import { APP_NAME } from "@/lib/brand";
import { wagmiConfig } from "@/lib/wagmi";
import { LogoMark } from "./Logo";

/**
 * Everything a visitor sees depends on things only their browser knows: the
 * wallet they connected, the live market. So the
 * server sends just the empty frame, and the screens draw once the page has
 * loaded in the browser.
 */
export function Providers({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, refetchOnWindowFocus: false } } }),
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        {mounted ? children : <Frame />}
      </QueryClientProvider>
    </WagmiProvider>
  );
}

/** The frame with nothing in it, shown for the instant before the page loads. */
function Frame() {
  return (
    <div className="stage">
      <div className="app">
        <main className="main" data-feed="true">
          <header className="bar" data-over="true">
            <span className="logo">
              <LogoMark />
              <span className="logo-word">{APP_NAME}</span>
            </span>
          </header>
        </main>
        <nav className="tabs" data-feed="true" />
      </div>
    </div>
  );
}
