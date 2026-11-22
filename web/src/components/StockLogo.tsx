"use client";

import { useState } from "react";

/**
 * A stock's own logo, on a small tile. If it cannot be had, the tile shows
 * the ticker instead.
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
