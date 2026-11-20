/**
 * Sets up a local chain for the site to run against.
 *
 * Real stock tokens on Base are built into the chain itself, so a local
 * Hardhat node cannot fork them. This deploys stand-ins instead: a mock USDC,
 * one mock token per listed stock, a mock router and the real StockUp
 * contract. Prices still come from the live market, through the site.
 *
 * It also puts the stand-in creator videos from web/samples where the site
 * looks for videos, posts a call for each, and has a handful of other test
 * wallets buy through them, so the feed opens with something in it.
 *
 *   pnpm hardhat node                                    (one terminal)
 *   pnpm hardhat run scripts/dev-chain.ts --network localhost
 *
 * Writes the addresses to web/src/chain/local.json.
 */
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import hre from "hardhat";
import { encodeFunctionData, parseUnits } from "viem";
import stocks from "../../web/src/lib/stocks.json";

const usd = (n: string) => parseUnits(n, 6);
const shares = (n: string) => parseUnits(n, 8);

// Rough prices, only used to size each stock's holding floor at about $10.
const ROUGH_PRICE: Record<string, number> = {
  NVDA: 146, SNDK: 753, GOOGL: 275, SPCX: 137, META: 598, AAPL: 350, MSFT: 500, ORCL: 240,
  TTWO: 209, HIMS: 45, MRNA: 30, MRVL: 90, BE: 110, HOOD: 73, LITE: 300, AAOI: 30,
};

const WEB = join(__dirname, "../../web");

/** Copies a sample video to where the site keeps videos, under its hash. */
function placeVideo(name: string): `0x${string}` {
  const from = join(WEB, "samples", `${name}.mp4`);
  const hex = createHash("sha256").update(readFileSync(from)).digest("hex");
  const dir = join(WEB, ".data", "videos");
  mkdirSync(dir, { recursive: true });
  copyFileSync(from, join(dir, `${hex}.mp4`));
  return `0x${hex}`;
}

async function main() {
  const [owner, creatorA, buyer, creatorB, ...crowd] = await hre.viem.getWalletClients();

  const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
  const router = await hre.viem.deployContract("MockRouter");
  const stockUp = await hre.viem.deployContract("StockUp", [usdc.address, router.address, owner.account.address]);

  const tokens: Record<string, `0x${string}`> = {};
  for (const s of stocks) {
    const token = await hre.viem.deployContract("MockToken", [s.name, s.symbol, 8]);
    tokens[s.ticker] = token.address;
    const floor = BigInt(Math.round((10 / (ROUGH_PRICE[s.ticker] ?? 100)) * 1e8));
    await stockUp.write.setStock([token.address, floor]);
  }

  for (const who of [owner, creatorA, buyer, creatorB]) {
    await usdc.write.mint([who.account.address, usd("1000")]);
  }

  const mint = async (ticker: string, to: `0x${string}`, amount: string) => {
    const token = await hre.viem.getContractAt("MockToken", tokens[ticker]);
    await token.write.mint([to, shares(amount)]);
  };

  // Two creators who hold stock, with a few calls already posted.
  await mint("NVDA", creatorA.account.address, "3");
  await mint("HOOD", creatorA.account.address, "12");
  await mint("SNDK", creatorB.account.address, "0.4");
  await mint("TTWO", creatorB.account.address, "2");

  const asA = { account: creatorA.account };
  const asB = { account: creatorB.account };
  await stockUp.write.postCall([tokens.NVDA, placeVideo("nvda"), "Holding through every dip. The chips are still sold out."], asA);
  await stockUp.write.postCall([tokens.SNDK, placeVideo("sndk"), "Eight for one split lands tomorrow. I am not selling a share."], asB);
  await stockUp.write.postCall([tokens.HOOD, placeVideo("hood"), "Every new trader I know opens this app first."], asA);
  await stockUp.write.postCall([tokens.TTWO, placeVideo("ttwo"), "GTA 6 is the biggest launch in games. I am holding into it."], asB);

  // Other wallets buy $5 through each call, so the counts are not all zero.
  const routerAbi = (await hre.artifacts.readArtifact("MockRouter")).abi;
  const buyThrough = async (callId: bigint, ticker: string, wallets: typeof crowd) => {
    for (const w of wallets) {
      const as = { account: w.account };
      const spend = usd("5");
      const swapIn = spend - spend / 100n;
      const out = BigInt(Math.round((4.95 / (ROUGH_PRICE[ticker] ?? 100)) * 1e8));
      const route = encodeFunctionData({
        abi: routerAbi,
        functionName: "swap",
        args: [usdc.address, tokens[ticker], swapIn, out, w.account.address],
      });
      await usdc.write.mint([w.account.address, spend]);
      await usdc.write.approve([stockUp.address, spend], as);
      await stockUp.write.buy([callId, spend, out, route], as);
    }
  };
  await buyThrough(1n, "NVDA", crowd.slice(0, 14));
  await buyThrough(2n, "SNDK", crowd.slice(0, 9));
  await buyThrough(3n, "HOOD", crowd.slice(3, 9));
  await buyThrough(4n, "TTWO", crowd.slice(10, 13));

  // The second creator then sells their Take-Two, which closes that link.
  const ttwo = await hre.viem.getContractAt("MockToken", tokens.TTWO);
  await ttwo.write.transfer([owner.account.address, await ttwo.read.balanceOf([creatorB.account.address])], asB);
  await stockUp.write.close([4n]);

  const out = {
    chainId: 31337,
    rpc: "http://127.0.0.1:8545",
    stockUp: stockUp.address,
    usdc: usdc.address,
    router: router.address,
    tokens,
    accounts: {
      owner: owner.account.address,
      creatorA: creatorA.account.address,
      buyer: buyer.account.address,
      creatorB: creatorB.account.address,
    },
  };

  const file = join(__dirname, "../../web/src/chain/local.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`StockUp ${stockUp.address}`);
  console.log(`Wrote ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
