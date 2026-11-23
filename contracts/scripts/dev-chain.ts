/**
 * Sets up a chain for the site to run against, with something in the feed.
 *
 * Real stock tokens on Base are built into the chain itself, so no other
 * chain can copy them. This deploys stand-ins instead: a mock USDC, one mock
 * token per listed stock, a mock router, the real StockUp contract and the
 * PopChingCards collectible cards.
 * Prices still come from the live market, through the site.
 *
 * It then posts a call for each example creator's clip (web/samples, listed
 * in web/samples/people/people.json) and has a handful of other wallets buy
 * through them.
 *
 * On this machine (writes web/src/chain/local.json):
 *
 *   pnpm hardhat node                                    (one terminal)
 *   pnpm hardhat run scripts/dev-chain.ts --network localhost
 *
 * On Base Sepolia, the public test network (writes web/src/chain/testnet.json):
 *
 *   pnpm hardhat run scripts/dev-chain.ts --network baseSepolia
 *
 * That one needs TESTNET_MNEMONIC in contracts/.env and test ETH in the
 * first wallet (see .env.example). It also deploys the desk that hands each
 * guest gas and test dollars, and moves most of the ETH to the sponsor
 * wallet that pays for it. The videos are not uploaded here: the site's
 * `pnpm samples` does that.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import hre from "hardhat";
import { encodeFunctionData, formatEther, parseEther, parseUnits } from "viem";
import people from "../../web/samples/people/people.json";
import stocks from "../../web/src/lib/stocks.json";

const usd = (n: string) => parseUnits(n, 6);
const shares = (n: string) => parseUnits(n, 8);

// Rough prices, only used to size each stock's holding floor at about $10.
const ROUGH_PRICE: Record<string, number> = {
  NVDA: 146, SNDK: 753, GOOGL: 275, SPCX: 137, META: 598, AAPL: 350, MSFT: 500, ORCL: 240,
  TTWO: 209, HIMS: 45, MRNA: 30, MRVL: 90, BE: 110, HOOD: 73, LITE: 300, AAOI: 30,
};

const WEB = join(__dirname, "../../web");

/** Anything that is not the node on this machine is the public test network. */
const PUBLIC = hre.network.name !== "localhost" && hre.network.name !== "hardhat";

/** Where each collectible card's metadata is served from: the site's /api/cards/<call id>. */
const CARDS_URI = PUBLIC ? "https://app.popching.com/api/cards/" : "http://localhost:3041/api/cards/";

// What each wallet needs in gas on the public test network, where it is not
// handed out for free. Fees there are a few millionths of an ETH per call.
const CREATOR_GAS = parseEther("0.0003");
const BUYER_GAS = parseEther("0.00004");
const OWNER_KEEPS = parseEther("0.002");

function videoHash(name: string): `0x${string}` {
  const from = join(WEB, "samples", `${name}.mp4`);
  const hex = createHash("sha256").update(readFileSync(from)).digest("hex");
  if (!PUBLIC) {
    // The local site keeps videos on disk, under their hash.
    const dir = join(WEB, ".data", "videos");
    mkdirSync(dir, { recursive: true });
    copyFileSync(from, join(dir, `${hex}.mp4`));
  }
  return `0x${hex}`;
}

// Only the clips whose video has been made are posted.
const clips = people.clips.filter((c) => existsSync(join(WEB, "samples", `${c.id}.mp4`)));

async function main() {
  const [owner, creatorA, buyer, creatorB, sponsor, c3, c4, c5, c6, ...crowd] = await hre.viem.getWalletClients();
  // The example creators, by the key they have in people.json.
  const creators = { aoi: creatorA, ren: creatorB, maya: c3, leo: c4, sofia: c5, kenji: c6 };
  type Who = keyof typeof creators;
  const publicClient = await hre.viem.getPublicClient();

  // On a real network a transaction is not done when it is sent, so every
  // write waits for its receipt before the next one goes out.
  const done = async (sent: Promise<`0x${string}`>) => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash: await sent });
    if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
    return receipt;
  };

  if (PUBLIC) {
    const balance = await publicClient.getBalance({ address: owner.account.address });
    console.log(`Deploying from ${owner.account.address} with ${formatEther(balance)} ETH`);
    if (balance < parseEther("0.008")) throw new Error("The deployer needs at least 0.008 test ETH.");
  }

  const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
  const router = await hre.viem.deployContract("MockRouter");
  const stockUp = await hre.viem.deployContract("StockUp", [usdc.address, router.address, owner.account.address]);
  const desk = PUBLIC ? await hre.viem.deployContract("GuestDesk", [usdc.address]) : null;
  const cards = await hre.viem.deployContract("PopChingCards", [stockUp.address, CARDS_URI, owner.account.address]);

  const tokens: Record<string, `0x${string}`> = {};
  for (const s of stocks) {
    const token = await hre.viem.deployContract("MockToken", [s.name, s.symbol, 8]);
    tokens[s.ticker] = token.address;
    const floor = BigInt(Math.round((10 / (ROUGH_PRICE[s.ticker] ?? 100)) * 1e8));
    await done(stockUp.write.setStock([token.address, floor]));
    console.log(`  ${s.ticker} ${token.address}`);
  }

  if (PUBLIC) {
    for (const who of Object.values(creators)) {
      await done(owner.sendTransaction({ to: who.account.address, value: CREATOR_GAS }));
    }
    for (const who of crowd) {
      await done(owner.sendTransaction({ to: who.account.address, value: BUYER_GAS }));
    }
  }

  for (const who of [owner, creatorA, buyer, creatorB]) {
    await done(usdc.write.mint([who.account.address, usd("1000")]));
  }

  const mint = async (ticker: string, to: `0x${string}`, amount: string) => {
    const token = await hre.viem.getContractAt("MockToken", tokens[ticker]);
    await done(token.write.mint([to, shares(amount)]));
  };

  // Each example creator holds the stock their clip is about, and posts it.
  const HOLDING: Record<string, string> = { NVDA: "3", SNDK: "0.4", HOOD: "12", TTWO: "2", GOOGL: "2", AAPL: "8" };
  for (const clip of clips) {
    const creator = creators[clip.by as Who];
    await mint(clip.ticker, creator.account.address, HOLDING[clip.ticker] ?? "1");
    await done(
      stockUp.write.postCall([tokens[clip.ticker], videoHash(clip.id), clip.caption], { account: creator.account }),
    );
  }
  console.log(`  ${clips.length} calls posted`);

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
      await done(usdc.write.mint([w.account.address, spend]));
      await done(usdc.write.approve([stockUp.address, spend], as));
      await done(stockUp.write.buy([callId, spend, out, route], as));
    }
    // About half of them collect the call's card.
    const collectors = wallets.filter((_, i) => i % 2 === 0);
    for (const w of collectors) await done(cards.write.collect([callId], { account: w.account }));
    console.log(`  ${wallets.length} bought through call ${callId}, ${collectors.length} collected its card`);
  };
  const BUYERS: Record<string, [number, number]> = {
    NVDA: [0, 11], AAPL: [0, 9], SNDK: [0, 8], HOOD: [2, 8], GOOGL: [1, 6], TTWO: [8, 11],
  };
  for (const [i, clip] of clips.entries()) {
    const [from, to] = BUYERS[clip.ticker] ?? [0, 2];
    await buyThrough(BigInt(i + 1), clip.ticker, crowd.slice(from, to));
  }

  // A creator who then sells: their link closes.
  for (const [i, clip] of clips.entries()) {
    if (!clip.soldAfterwards) continue;
    const creator = creators[clip.by as Who];
    const token = await hre.viem.getContractAt("MockToken", tokens[clip.ticker]);
    const held = await token.read.balanceOf([creator.account.address]);
    await done(token.write.transfer([owner.account.address, held], { account: creator.account }));
    await done(stockUp.write.close([BigInt(i + 1)]));
  }

  if (PUBLIC) {
    // The sponsor pays for guests, so that is where the rest of the ETH goes.
    const left = await publicClient.getBalance({ address: owner.account.address });
    if (left > OWNER_KEEPS * 2n) {
      await done(owner.sendTransaction({ to: sponsor.account.address, value: left - OWNER_KEEPS }));
    }
    const funded = await publicClient.getBalance({ address: sponsor.account.address });
    console.log(`  sponsor ${sponsor.account.address} holds ${formatEther(funded)} ETH`);
  }

  const out = {
    chainId: await publicClient.getChainId(),
    ...(PUBLIC ? {} : { rpc: "http://127.0.0.1:8545" }),
    stockUp: stockUp.address,
    usdc: usdc.address,
    router: router.address,
    ...(desk ? { desk: desk.address } : {}),
    cards: cards.address,
    tokens,
    accounts: {
      owner: owner.account.address,
      creatorA: creatorA.account.address,
      buyer: buyer.account.address,
      creatorB: creatorB.account.address,
      ...(PUBLIC ? { sponsor: sponsor.account.address } : {}),
    },
    creators: Object.fromEntries(Object.entries(creators).map(([key, w]) => [key, w.account.address])),
  };

  const file = join(WEB, "src/chain", PUBLIC ? "testnet.json" : "local.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`StockUp ${stockUp.address}`);
  console.log(`Wrote ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
