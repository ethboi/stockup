import type { NextConfig } from "next";

// The Base Account connector pulls in Coinbase's server SDK when the site is
// rendered on the server. That SDK refers to optional x402 payment packages
// which are not installed and are never used here, so they resolve to a stub.
const unused = "./src/stubs/empty.cjs";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
