/**
 * Makes an example creator sell the stock behind one of their clips, then
 * closes the clip, so its buy button shuts. Used for the demo video, where an
 * example creator hypes a stock and sells it.
 *
 *   CLIP=leo-spcx pnpm hardhat run scripts/sell-clip.ts --network baseSepolia
 *
 * Example wallets and test tokens only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import hre from "hardhat";
import people from "../../web/samples/people/people.json";

const WEB = join(__dirname, "../../web");
const PUBLIC = hre.network.name !== "localhost" && hre.network.name !== "hardhat";

async function main() {
  const id = process.env.CLIP;
  const clip = people.clips.find((c) => c.id === id);
  if (!clip) throw new Error(`No clip ${id} in people.json`);
  const deployed = JSON.parse(readFileSync(join(WEB, "src/chain", PUBLIC ? "testnet.json" : "local.json"), "utf8"));
  const [owner, creatorA, , creatorB, , c3, c4, c5, c6] = await hre.viem.getWalletClients();
  const creators = { aoi: creatorA, ren: creatorB, maya: c3, leo: c4, sofia: c5, kenji: c6 };
  const creator = creators[clip.by as keyof typeof creators];
  const token = deployed.tokens[clip.ticker] as `0x${string}`;
  const publicClient = await hre.viem.getPublicClient();
  const done = async (sent: Promise<`0x${string}`>) => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash: await sent });
    if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
    return receipt;
  };

  const stockUp = await hre.viem.getContractAt("StockUp", deployed.stockUp);
  const count = await stockUp.read.callCount();
  const [calls] = await stockUp.read.page([1n, count]);
  const index = calls.findIndex(
    (c) => c.creator.toLowerCase() === creator.account.address.toLowerCase() && c.stock.toLowerCase() === token.toLowerCase(),
  );
  if (index < 0) throw new Error(`${clip.by} has no call on ${clip.ticker}`);
  const callId = BigInt(index + 1);

  const stock = await hre.viem.getContractAt("MockToken", token);
  const held = await stock.read.balanceOf([creator.account.address]);
  if (held > 0n) {
    const sold = await done(stock.write.transfer([owner.account.address, held], { account: creator.account }));
    console.log(`${clip.by} sold ${clip.ticker}: tx ${sold.transactionHash}`);
  }
  const closed = await done(stockUp.write.close([callId]));
  console.log(`call ${callId} closed: tx ${closed.transactionHash}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
