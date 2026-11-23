/**
 * Adds the PopChingCards collectible cards to a StockUp that is already
 * deployed, without touching StockUp or the calls and buys on it, and writes
 * the cards' address into web/src/chain/testnet.json.
 *
 *   pnpm hardhat run scripts/deploy-cards.ts --network baseSepolia
 *
 * Then about half of the stand-in buyers (the project's own wallets, from
 * TESTNET_MNEMONIC) collect the card of each call they bought through, so the
 * cards are not all at edition zero. A fresh chain gets its cards from
 * dev-chain.ts instead.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import hre from "hardhat";
import { formatEther } from "viem";

const FILE = join(__dirname, "../../web/src/chain/testnet.json");
const URI = "https://app.popching.com/api/cards/";

async function main() {
  const deployed = JSON.parse(readFileSync(FILE, "utf8"));
  if (deployed.cards) throw new Error(`Cards are already deployed at ${deployed.cards}.`);
  const [owner, ...rest] = await hre.viem.getWalletClients();
  const publicClient = await hre.viem.getPublicClient();
  const done = async (sent: Promise<`0x${string}`>) => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash: await sent });
    if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
    return receipt;
  };

  console.log(`Deploying from ${owner.account.address} with ${formatEther(await publicClient.getBalance({ address: owner.account.address }))} ETH`);
  const stockUp = await hre.viem.getContractAt("StockUp", deployed.stockUp);
  const cards = await hre.viem.deployContract("PopChingCards", [stockUp.address, URI, owner.account.address]);
  console.log(`PopChingCards ${cards.address}`);

  // Write it down now, so a failure below does not leave it unrecorded.
  deployed.cards = cards.address;
  writeFileSync(FILE, JSON.stringify(deployed, null, 2) + "\n");

  // The stand-in buyers are wallets 9 and up of the phrase (see dev-chain.ts).
  const crowd = rest.slice(8, 40);
  const count = await stockUp.read.callCount();
  for (let id = 1n; id <= count; id++) {
    const bought = [];
    for (const w of crowd) if (await stockUp.read.hasBought([id, w.account.address])) bought.push(w);
    const collectors = bought.filter((_, i) => i % 2 === 0);
    for (const w of collectors) {
      const gas = await publicClient.getBalance({ address: w.account.address });
      if (gas === 0n) continue;
      await done(cards.write.collect([id], { account: w.account }));
    }
    console.log(`  call ${id}: ${bought.length} bought, ${collectors.length} collected`);
  }
  console.log(`Wrote ${FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
