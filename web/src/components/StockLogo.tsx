"use client";

import { useState } from "react";

/**
 * A stock's own logo, in a round frame. Until it loads, and if it cannot be
 * had, the frame shows what is behind it: a gold coin, or the ticker.
 */
export function StockLogo({ ticker, className }: { ticker: string; className: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={className} data-logo={!failed}>
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element -- a small picture from the site's own address
        <img src={`/api/logo/${ticker}`} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      )}
      <span className="logo-fallback" aria-hidden="true">
        {ticker}
      </span>
    </span>
  );
}
