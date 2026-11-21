// Puts the stand-in creator videos from web/samples into the hosted video
// store, each under its own hash, where the hosted site plays clips from.
// The calls that point at them are posted by contracts/scripts/dev-chain.ts.
//
//   pnpm samples        (needs BLOB_READ_WRITE_TOKEN, e.g. from `vercel env pull`)
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { put } from "@vercel/blob";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(join(web, ".env.local"));
} catch {}

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("BLOB_READ_WRITE_TOKEN is not set. Run `vercel env pull .env.local` first.");
  process.exit(1);
}

const dir = join(web, "samples");
const hashes = {};
for (const name of readdirSync(dir).filter((f) => f.endsWith(".mp4")).sort()) {
  const bytes = readFileSync(join(dir, name));
  const hex = createHash("sha256").update(bytes).digest("hex");
  const blob = await put(`videos/${hex}.mp4`, bytes, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "video/mp4",
    cacheControlMaxAge: 365 * 24 * 3600,
  });
  hashes[name.replace(/\.mp4$/, "")] = `0x${hex}`;
  console.log(`${name}  0x${hex}\n  ${blob.url}`);
}

// The site reads these to show the example clips before the contracts are up.
writeFileSync(join(web, "src/chain/samples.json"), JSON.stringify(hashes, null, 2) + "\n");
console.log("Wrote src/chain/samples.json");
