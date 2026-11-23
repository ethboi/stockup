// Keeps PopChing's wallets on Base Sepolia in test ETH, from Coinbase's
// developer faucet. Once an hour it claims a share of the day's allowance
// (0.1 ETH a day for one address, spread over the day), however much the
// wallet already holds, so a store builds up. Runs under pm2 (pm2.config.cjs).
//
// Before the test build's contracts are up (no stockUp address in
// web/src/chain/testnet.json) it fills the deployer, which pays for the
// deploy. Afterwards it fills the sponsor, which gives every guest visitor
// a little gas.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatEther, parseEther } from "viem";
import { mnemonicToAccount } from "viem/accounts";

const here = dirname(fileURLToPath(import.meta.url));
process.loadEnvFile(join(here, "..", ".env"));
const { chain, topUp } = await import("./faucet-lib.mjs");

const ROUND_MS = 60 * 60_000;
// 40 claims of 0.0001 an hour is 0.096 ETH a day, just under the faucet's 0.1.
const CLAIMS_PER_ROUND = 40;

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
  try {
    const balance = await chain.getBalance({ address });
    log(`${who} ${address} holds ${formatEther(balance)} ETH`);
    await topUp(address, balance + parseEther("0.0001") * BigInt(CLAIMS_PER_ROUND), {
      maxClaims: CLAIMS_PER_ROUND,
      log,
    });
  } catch (err) {
    log(`round failed: ${String(err?.message ?? err).slice(0, 200)}`);
  }
  await new Promise((r) => setTimeout(r, ROUND_MS));
}
