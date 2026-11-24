import type { NextConfig } from "next";

// The Base Account connector pulls in Coinbase's server SDK when the site is
// rendered on the server. That SDK refers to optional x402 payment packages
// which are not installed and are never used here, so they resolve to a stub.
const unused = "./src/stubs/empty.cjs";

const nextConfig: NextConfig = {
  // Next's own badge sits in the bottom left corner while developing, which
  // is exactly where the Feed tab is.
  devIndicators: false,
  // Other devices allowed to load the dev site, such as a phone on the same
  // network: DEV_ORIGINS=192.168.1.20 in .env.local.
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").map((h) => h.trim()).filter(Boolean),
  cacheComponents: true,
  // The example clips' stills and the stock logos, which the share pictures of
  // clips and creators read from disk (src/og/cards.ts).
  outputFileTracingIncludes: { "/**": ["./public/og/*.jpg", "./src/og/logos/*.png"] },
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No other site may show these pages in a frame. A guest wallet signs
          // without asking, so a framed page could be used to trick a visitor
          // into a buy. (If the app ever runs as a mini app inside another
          // app's frame, that host has to be allowed here.)
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Logos are passed through from elsewhere: even if one were not a
        // plain picture, opened on its own it can do nothing. Later rules win.
        source: "/api/logo/:path*",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; sandbox; frame-ancestors 'none'" }],
      },
    ];
  },
  turbopack: {
    resolveAlias: {
      "@x402/core/client": unused,
      "@x402/evm": unused,
      "@x402/evm/exact/client": unused,
      "@x402/evm/upto/client": unused,
      "@x402/svm/exact/client": unused,
    },
  },
};

export default nextConfig;
