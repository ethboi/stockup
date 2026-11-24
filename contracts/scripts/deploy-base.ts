/**
 * Puts PopChing on Base mainnet: the StockUp contract, the PopChingCards
 * collectible cards, and every stock in web/src/lib/stocks.json listed with a
 * holding floor of about $10 at today's price.
 *
 * Dry run (reads from Base, sends nothing, needs no key):
 *
 *   pnpm hardhat run scripts/deploy-base.ts --network base
 *
 * It prints each stock's price and floor, the gas the deployment needs and
 * what that costs today. The real thing needs BASE_DEPLOYER_KEY in
 * contracts/.env, a little ETH on Base in that wallet, and CONFIRM=base:
 *
 *   CONFIRM=base pnpm hardhat run scripts/deploy-base.ts --network base
 *
 * The real run also needs OWNER=0x...: both contracts are offered to that
 * wallet, so the deployer's key (kept in a file on this machine) does not stay
 * in control. They use two-step ownership, so the new owner must call
 * acceptOwnership() on each before it counts. OWNER=deployer keeps the
 * deployer as owner on purpose.
 *
 * The real run writes the addresses to web/src/chain/base.json, which the
 * site reads in Base mode (NEXT_PUBLIC_CHAIN=base).
 *
 * Base's stock tokens are built into the chain itself, so they cannot be run
 * on a copy of Base on this machine. `pnpm sim:mainnet` is the rehearsal for
 * the contract's buys: it runs a whole post, buy, sell and close against live
 * Base state in a single eth_call.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import hre from "hardhat";
import { encodeDeployData, erc20Abi, isAddress, formatEther, formatGwei, parseEther, type Address } from "viem";
import stocks from "../../web/src/lib/stocks.json";

const USDC: Address = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
/** KyberSwap's meta aggregation router on Base, the one the site builds routes for. */
const KYBER_ROUTER: Address = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
const CARDS_URI = "https://app.popching.com/api/cards/";
/** What a creator must hold to post, in dollars at today's price. */
const FLOOR_USD = 10;
/** Measured on the local chain: setStock on a fresh stock costs about this. */
const SET_STOCK_GAS = 50_000n;
const FILE = join(__dirname, "../../web/src/chain/base.json");

/** Today's price of each stock, from its deepest USDC pool on Base. */
async function prices(): Promise<Map<string, number>> {
  const best = new Map<string, { price: number; depth: number }>();
  const addresses = stocks.map((s) => s.address);
  for (let i = 0; i < addresses.length; i += 30) {
    const batch = addresses.slice(i, i + 30).join(",");
    const pairs = await fetch(`https://api.dexscreener.com/tokens/v1/base/${batch}`).then((r) => r.json());
    for (const p of pairs as {
      baseToken: { address: string };
      quoteToken: { address: string };
      priceUsd?: string;
      liquidity?: { usd?: number };
    }[]) {
      if (p.quoteToken.address.toLowerCase() !== USDC.toLowerCase() || !p.priceUsd) continue;
      const key = p.baseToken.address.toLowerCase();
      const depth = p.liquidity?.usd ?? 0;
      if (depth > (best.get(key)?.depth ?? -1)) best.set(key, { price: Number(p.priceUsd), depth });
    }
  }
  return new Map([...best].map(([k, v]) => [k, v.price]));
}

async function main() {
  const publicClient = await hre.viem.getPublicClient();
  const chainId = await publicClient.getChainId();
  if (hre.network.name !== "base" || chainId !== 8453) throw new Error("Run this with --network base.");

  const wallets = await hre.viem.getWalletClients().catch(() => []);
  const deployer = wallets[0];
  const real = process.env.CONFIRM === "base";
  if (real && !deployer) throw new Error("CONFIRM=base needs BASE_DEPLOYER_KEY in contracts/.env.");
  const ownerSetting = process.env.OWNER;
  if (real && !ownerSetting) throw new Error("CONFIRM=base needs OWNER=0x... (the wallet that should control the contracts), or OWNER=deployer.");
  if (ownerSetting && ownerSetting !== "deployer" && !isAddress(ownerSetting)) throw new Error(`OWNER is not an address: ${ownerSetting}`);

  // Each stock's floor, from today's price.
  const price = await prices();
  const listing: { ticker: string; address: Address; floor: bigint; price: number }[] = [];
  for (const s of stocks) {
    const p = price.get(s.address.toLowerCase());
    if (!p) {
      console.log(`  ${s.ticker.padEnd(6)} no USDC price today, not listed`);
      continue;
    }
    const decimals = await publicClient.readContract({ address: s.address as Address, abi: erc20Abi, functionName: "decimals" });
    const floor = BigInt(Math.round((FLOOR_USD / p) * 10 ** decimals));
    listing.push({ ticker: s.ticker, address: s.address as Address, floor, price: p });
    console.log(`  ${s.ticker.padEnd(6)} $${p.toFixed(2).padStart(8)}  floor ${floor} (${decimals} decimals)`);
  }

  // What it costs: both deployments estimated against Base, plus the listings.
  const from = deployer?.account.address ?? ("0x000000000000000000000000000000000000dEaD" as Address);
  const stockUpArt = await hre.artifacts.readArtifact("StockUp");
  const cardsArt = await hre.artifacts.readArtifact("PopChingCards");
  const stockUpGas = await publicClient.estimateGas({
    account: from,
    data: encodeDeployData({ abi: stockUpArt.abi, bytecode: stockUpArt.bytecode as `0x${string}`, args: [USDC, KYBER_ROUTER, from] }),
  });
  const cardsGas = await publicClient.estimateGas({
    account: from,
    data: encodeDeployData({
      abi: cardsArt.abi,
      bytecode: cardsArt.bytecode as `0x${string}`,
      args: [from, CARDS_URI, from],
    }),
  });
  const gas = stockUpGas + cardsGas + SET_STOCK_GAS * BigInt(listing.length) + (ownerSetting && ownerSetting !== "deployer" ? 100_000n : 0n);
  const gasPrice = await publicClient.getGasPrice();
  const cost = gas * gasPrice;
  console.log(
    `Gas: StockUp ${stockUpGas}, PopChingCards ${cardsGas}, ${listing.length} listings; ` +
      `about ${gas} at ${formatGwei(gasPrice)} gwei = ${formatEther(cost)} ETH (L1 data fee comes on top, usually smaller)`,
  );

  if (!real) {
    console.log("Dry run: nothing sent. Set CONFIRM=base (and BASE_DEPLOYER_KEY) to deploy.");
    return;
  }

  const done = async (sent: Promise<`0x${string}`>) => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash: await sent });
    if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
    return receipt;
  };
  const balance = await publicClient.getBalance({ address: deployer.account.address });
  console.log(`BASE MAINNET: deploying from ${deployer.account.address} with ${formatEther(balance)} ETH`);
  if (balance < (cost * 3n) / 2n || balance < parseEther("0.0002")) throw new Error("Not enough ETH for the deployment.");

  const startBlock = await publicClient.getBlockNumber();
  const stockUp = await hre.viem.deployContract("StockUp", [USDC, KYBER_ROUTER, deployer.account.address]);
  console.log(`StockUp        ${stockUp.address}`);
  const cards = await hre.viem.deployContract("PopChingCards", [stockUp.address, CARDS_URI, deployer.account.address]);
  console.log(`PopChingCards  ${cards.address}`);

  // Written down straight away, so a failure below does not leave them unrecorded.
  const record = {
    chainId,
    stockUp: stockUp.address,
    cards: cards.address,
    startBlock: Number(startBlock),
    deployer: deployer.account.address,
    owner: deployer.account.address,
    floors: {} as Record<string, { floor: string; priceUsd: number }>,
  };
  const save = () => writeFileSync(FILE, JSON.stringify(record, null, 2) + "\n");
  save();

  for (const l of listing) {
    await done(stockUp.write.setStock([l.address, l.floor]));
    record.floors[l.ticker] = { floor: l.floor.toString(), priceUsd: l.price };
    save();
    console.log(`  listed ${l.ticker}`);
  }

  const owner = ownerSetting === "deployer" ? undefined : (ownerSetting as Address | undefined);
  if (owner && owner.toLowerCase() !== deployer.account.address.toLowerCase()) {
    await done(stockUp.write.transferOwnership([owner]));
    await done(cards.write.transferOwnership([owner]));
    // Written now so the traction count leaves this wallet out from the start,
    // though it only becomes owner once it accepts on each contract.
    record.owner = owner;
    save();
    console.log(`Both contracts offered to ${owner}: it must call acceptOwnership() on each.`);
  }

  const left = await publicClient.getBalance({ address: deployer.account.address });
  console.log(`Spent ${formatEther(balance - left)} ETH. Wrote ${FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
