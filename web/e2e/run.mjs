// Runs the browser checks one after another and stops with a failure if any fails.
//
//   pnpm e2e                 against the site on this machine (http://localhost:3041)
//   pnpm e2e:live            against https://app.popching.com and https://popching.com
//
// The test-network build runs flow_testnet, check_home, check_follow and
// check_wallets. flow_trial is for a site in trial mode and runs only when
// asked for by name: `node e2e/run.mjs local flow_trial`.
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [where = "local", ...only] = process.argv.slice(2);
const live = where === "live";
const app = live ? "https://app.popching.com" : "http://localhost:3041";
const home = live ? "https://popching.com" : "http://localhost:3041";
const out = mkdtempSync(join(tmpdir(), "popching-e2e-"));

const CHECKS = {
  flow_testnet: [out, app],
  check_home: [home],
  check_follow: [out, app],
  check_wallets: [app],
  flow_trial: [out, app],
};
const names = only.length ? only : ["flow_testnet", "check_home", "check_follow", "check_wallets"];

let failed = 0;
for (const name of names) {
  console.log(`\n== ${name} (${live ? "live" : "local"})`);
  const run = spawnSync(process.execPath, [join(import.meta.dirname, `${name}.cjs`), ...CHECKS[name]], {
    stdio: ["ignore", "pipe", "inherit"],
    encoding: "utf8",
  });
  process.stdout.write(run.stdout);
  const summary = /(\d+) of (\d+) passed/.exec(run.stdout);
  if (run.status !== 0 || !summary || summary[1] !== summary[2]) failed++;
}
console.log(`\nScreenshots and recordings: ${out}`);
console.log(failed ? `${failed} of ${names.length} checks failed` : `All ${names.length} checks passed`);
process.exitCode = failed ? 1 : 0;
