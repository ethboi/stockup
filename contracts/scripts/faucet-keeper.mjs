// Keeps PopChing's wallets on Base Sepolia in test ETH, from Coinbase's
// developer faucet, round after round. Runs under pm2 (pm2.config.cjs).
//
// Before the test build's contracts are up (no stockUp address in
// web/src/chain/testnet.json) it fills the deployer, which pays for the
// deploy. Afterwards it fills the sponsor, which gives every guest visitor
// a little gas, and so runs down as people use the site.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatEther, parseEther } from "viem";
import { mnemonicToAccount } from "viem/accounts";

const here = dirname(fileURLToPath(import.meta.url));
process.loadEnvFile(join(here, "..", ".env"));
const { chain, topUp } = await import("./faucet-lib.mjs");

const ROUND_MS = 10 * 60_000;
const RULES = {
  // [refill below this, up to this]
  deployer: [parseEther("0.012"), parseEther("0.012")],
  sponsor: [parseEther("0.01"), parseEther("0.03")],
};

const stamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");
const log = (line) => console.log(`${stamp()} ${line}`);

function target() {
  let deployed = null;
  try {
    deployed = JSON.parse(readFileSync(join(here, "../../web/src/chain/testnet.json"), "utf8"));
  } catch {}
  if (deployed?.stockUp && deployed.accounts?.sponsor) return ["sponsor", deployed.accounts.sponsor];
  return ["deployer", mnemonicToAccount(process.env.TESTNET_MNEMONIC).address];
}

for (;;) {
  const [who, address] = target();
  const [below, upTo] = RULES[who];
  try {
    const balance = await chain.getBalance({ address });
    if (balance < below) await topUp(address, upTo, { log });
    else log(`${who} ${address} holds ${formatEther(balance)} ETH: enough`);
  } catch (err) {
    log(`round failed: ${String(err?.message ?? err).slice(0, 200)}`);
  }
  await new Promise((r) => setTimeout(r, ROUND_MS));
}
