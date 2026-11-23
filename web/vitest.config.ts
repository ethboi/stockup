import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests for the site's own logic: `pnpm test`. The browser checks of whole
// screens are in e2e/ (see e2e/README.md).
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // Next.js makes server-only throw outside the server; in a test it is just a marker.
      "server-only": path.resolve(__dirname, "tests/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
