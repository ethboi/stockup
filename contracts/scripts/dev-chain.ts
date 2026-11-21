/**
 * Sets up a chain for the site to run against, with something in the feed.
 *
 * Real stock tokens on Base are built into the chain itself, so no other
 * chain can copy them. This deploys stand-ins instead: a mock USDC, one mock
 * token per listed stock, a mock router and the real StockUp contract.
 * Prices still come from the live market, through the site.
 *
 * It then posts a call for each stand-in creator video in web/samples and
 * has a handful of other wallets buy through them.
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
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import hre from "hardhat";
import { encodeFunctionData, formatEther, parseEther, parseUnits } from "viem";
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

async function main() {
  const [owner, creatorA, buyer, creatorB, sponsor, ...crowd] = await hre.viem.getWalletClients();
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

  const tokens: Record<string, `0x${string}`> = {};
  for (const s of stocks) {
    const token = await hre.viem.deployContract("MockToken", [s.name, s.symbol, 8]);
    tokens[s.ticker] = token.address;
    const floor = BigInt(Math.round((10 / (ROUGH_PRICE[s.ticker] ?? 100)) * 1e8));
    await done(stockUp.write.setStock([token.address, floor]));
    console.log(`  ${s.ticker} ${token.address}`);
  }

  if (PUBLIC) {
    for (const who of [creatorA, creatorB]) {
      await done(owner.sendTransaction({ to: who.account.address, value: CREATOR_GAS }));
    }
    for (const who of crowd.slice(0, 14)) {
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

  // Two creators who hold stock, with a few calls already posted.
  await mint("NVDA", creatorA.account.address, "3");
  await mint("HOOD", creatorA.account.address, "12");
  await mint("SNDK", creatorB.account.address, "0.4");
  await mint("TTWO", creatorB.account.address, "2");

  const asA = { account: creatorA.account };
  const asB = { account: creatorB.account };
  await done(stockUp.write.postCall([tokens.NVDA, videoHash("nvda"), "Holding through every dip. The chips are still sold out."], asA));
  await done(stockUp.write.postCall([tokens.SNDK, videoHash("sndk"), "Eight for one split lands tomorrow. I am not selling a share."], asB));
  await done(stockUp.write.postCall([tokens.HOOD, videoHash("hood"), "Every new trader I know opens this app first."], asA));
  await done(stockUp.write.postCall([tokens.TTWO, videoHash("ttwo"), "GTA 6 is the biggest launch in games. I am holding into it."], asB));
  console.log("  four calls posted");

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
    console.log(`  ${wallets.length} bought through call ${callId}`);
  };
  await buyThrough(1n, "NVDA", crowd.slice(0, 14));
  await buyThrough(2n, "SNDK", crowd.slice(0, 9));
  await buyThrough(3n, "HOOD", crowd.slice(3, 9));
  await buyThrough(4n, "TTWO", crowd.slice(10, 13));

  // The second creator then sells their Take-Two, which closes that link.
  const ttwo = await hre.viem.getContractAt("MockToken", tokens.TTWO);
  await done(ttwo.write.transfer([owner.account.address, await ttwo.read.balanceOf([creatorB.account.address])], asB));
  await done(stockUp.write.close([4n]));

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
    tokens,
    accounts: {
      owner: owner.account.address,
      creatorA: creatorA.account.address,
      buyer: buyer.account.address,
      creatorB: creatorB.account.address,
      ...(PUBLIC ? { sponsor: sponsor.account.address } : {}),
    },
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
