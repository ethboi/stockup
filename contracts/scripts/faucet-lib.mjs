// Claims test ETH on Base Sepolia from Coinbase's developer faucet: 0.0001
// ETH a claim, up to 1,000 claims a day for one address, and about ten in a
// burst before it asks for a pause. Needs CDP_API_KEY_ID and
// CDP_API_KEY_SECRET in the environment; neither is ever printed.
import { CdpClient } from "@coinbase/cdp-sdk";
import { createPublicClient, formatEther, http } from "viem";
import { baseSepolia } from "viem/chains";

const DRIP = 100_000_000_000_000n; // 0.0001 ETH
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const chain = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org"),
});

let cdp;

/**
 * Claims until `address` holds `want` wei, or `maxClaims` have been made.
 * Returns what it ended with. `log` gets a line now and then.
 */
export async function topUp(address, want, { maxClaims = 300, log = console.log } = {}) {
  cdp ??= new CdpClient();
  const start = await chain.getBalance({ address });
  if (start >= want) return { claims: 0, balance: start };
  log(`${address} holds ${formatEther(start)} ETH; topping up to ${formatEther(want)}`);

  const claims = Math.min(maxClaims, Number((want - start + DRIP - 1n) / DRIP));
  let done = 0;
  let waits = 0;
  let last;
  while (done < claims) {
    try {
      last = (await cdp.evm.requestFaucet({ address, network: "base-sepolia", token: "eth" })).transactionHash;
      done++;
      waits = 0;
      if (done % 20 === 0) log(`  ${done} of ${claims} claims`);
      await sleep(250);
    } catch (err) {
      const text = String(err?.message ?? err);
      if (/rate limit/i.test(text) && waits < 20) {
        waits++;
        await sleep(30_000);
        continue;
      }
      // Any other refusal, or a limit that does not lift (the daily one): stop here.
      log(`  claim ${done + 1} refused: ${text.slice(0, 200)}`);
      break;
    }
  }
  if (last) await chain.waitForTransactionReceipt({ hash: last, timeout: 120_000 }).catch(() => {});
  const balance = await chain.getBalance({ address });
  log(`  ${done} claims made; ${address} now holds ${formatEther(balance)} ETH`);
  return { claims: done, balance };
}
