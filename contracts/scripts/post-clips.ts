/**
 * Posts the example clips that are not on the chain yet, on a chain that
 * dev-chain.ts has already set up. Use it after new clips are made, instead
 * of setting the whole chain up again:
 *
 *   pnpm hardhat run scripts/post-clips.ts --network baseSepolia
 *   pnpm hardhat run scripts/post-clips.ts --network localhost
 *
 * For each clip in web/samples/people/people.json whose video is in
 * web/samples and whose creator has no call on that stock yet, the creator is
 * given the stock (sized to the band in the clip's made-up history), posts
 * the call, and a few of the stand-in buyers buy $5 through it. A clip whose
 * creator sold afterwards is then closed. Upload the new videos with the
 * site's `pnpm samples` as well, or the clips have nothing to play.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import hre from "hardhat";
import { encodeFunctionData, formatEther, parseEther, parseUnits } from "viem";
import people from "../../web/samples/people/people.json";

const usd = (n: number) => parseUnits(n.toFixed(6), 6);
const WEB = join(__dirname, "../../web");
const PUBLIC = hre.network.name !== "localhost" && hre.network.name !== "hardhat";

// Rough prices, only used to size each creator's holding.
const ROUGH_PRICE: Record<string, number> = {
  NVDA: 146, SNDK: 753, GOOGL: 275, SPCX: 137, META: 598, AAPL: 350, MSFT: 500, ORCL: 240,
  TTWO: 209, HIMS: 45, MRNA: 30, MRVL: 90, BE: 110, HOOD: 73, LITE: 300, AAOI: 30,
};
/** Gas a wallet should have before it acts, on the public test network. */
const CREATOR_GAS = parseEther("0.0002");
const BUYER_GAS = parseEther("0.00003");
/** The most stand-in buyers sent through one new clip. */
const MAX_BUYERS = 6;

function videoHash(name: string): `0x${string}` {
  const from = join(WEB, "samples", `${name}.mp4`);
  const hex = createHash("sha256").update(readFileSync(from)).digest("hex");
  if (!PUBLIC) {
    const dir = join(WEB, ".data", "videos");
    mkdirSync(dir, { recursive: true });
    copyFileSync(from, join(dir, `${hex}.mp4`));
  }
  return `0x${hex}`;
}

async function main() {
  const deployed = JSON.parse(readFileSync(join(WEB, "src/chain", PUBLIC ? "testnet.json" : "local.json"), "utf8"));
  const [owner, creatorA, , creatorB, , c3, c4, c5, c6, ...crowd] = await hre.viem.getWalletClients();
  const creators = { aoi: creatorA, ren: creatorB, maya: c3, leo: c4, sofia: c5, kenji: c6 };
  type Who = keyof typeof creators;
  const publicClient = await hre.viem.getPublicClient();
  const done = async (sent: Promise<`0x${string}`>) => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash: await sent });
    if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
    return receipt;
  };
  const gasUp = async (to: `0x${string}`, want: bigint) => {
    if (!PUBLIC) return;
    const has = await publicClient.getBalance({ address: to });
    if (has < want) await done(owner.sendTransaction({ to, value: want - has }));
  };

  const stockUp = await hre.viem.getContractAt("StockUp", deployed.stockUp);
  const usdc = await hre.viem.getContractAt("MockToken", deployed.usdc);
  const routerAbi = (await hre.artifacts.readArtifact("MockRouter")).abi;
  console.log(`Posting from ${owner.account.address} with ${formatEther(await publicClient.getBalance({ address: owner.account.address }))} ETH`);

  // What is already on the chain: one call per creator and stock.
  const count = await stockUp.read.callCount();
  const posted = new Set<string>();
  if (count > 0n) {
    const [calls] = await stockUp.read.page([1n, count]);
    for (const c of calls) posted.add(`${c.creator.toLowerCase()}:${c.stock.toLowerCase()}`);
  }

  let next = count + 1n;
  let made = 0;
  for (const clip of people.clips) {
    if (!existsSync(join(WEB, "samples", `${clip.id}.mp4`))) continue;
    const creator = creators[clip.by as Who];
    const token = deployed.tokens[clip.ticker] as `0x${string}` | undefined;
    if (!creator || !token) continue;
    if (posted.has(`${creator.account.address.toLowerCase()}:${token.toLowerCase()}`)) continue;

    // The holding behind the clip, about the size of its band.
    const price = ROUGH_PRICE[clip.ticker] ?? 100;
    const dollars = Math.max(clip.history.band, 20) * 1.3;
    const stock = await hre.viem.getContractAt("MockToken", token);
    await done(stock.write.mint([creator.account.address, parseUnits((dollars / price).toFixed(8), 8)]));
    await gasUp(creator.account.address, CREATOR_GAS);
    await done(stockUp.write.postCall([token, videoHash(clip.id), clip.caption], { account: creator.account }));
    const callId = next++;
    made++;

    // A few stand-in buyers, more for the clips the history says were popular.
    const n = Math.min(MAX_BUYERS, Math.max(1, Math.round(clip.history.buyers / 6)));
    const start = (made * 3) % Math.max(1, crowd.length - n);
    for (const w of crowd.slice(start, start + n)) {
      await gasUp(w.account.address, BUYER_GAS);
      const spend = usd(5);
      const swapIn = spend - spend / 100n;
      const out = BigInt(Math.round((4.95 / price) * 1e8));
      const route = encodeFunctionData({
        abi: routerAbi,
        functionName: "swap",
        args: [deployed.usdc, token, swapIn, out, w.account.address],
      });
      await done(usdc.write.mint([w.account.address, spend]));
      await done(usdc.write.approve([deployed.stockUp, spend], { account: w.account }));
      await done(stockUp.write.buy([callId, spend, out, route], { account: w.account }));
    }

    // A creator who sold afterwards: their link closes.
    if (clip.soldAfterwards) {
      const held = await stock.read.balanceOf([creator.account.address]);
      await done(stock.write.transfer([owner.account.address, held], { account: creator.account }));
      await done(stockUp.write.close([callId]));
    }
    console.log(`  ${clip.id}: call ${callId}, ${n} bought${clip.soldAfterwards ? ", closed" : ""}`);
  }
  console.log(made ? `${made} clips posted` : "Every clip with a video is already on the chain");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
