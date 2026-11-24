// PopChing's traction, read straight from the chain: calls, creators, buys,
// buyers, dollars and cards collected, with the project's own wallets (the deployer, the
// example creators, the stand-in buyers and the guest sponsor) counted apart
// from everyone else.
//
//   node scripts/stats.mjs            the test build on Base Sepolia
//   node scripts/stats.mjs --base     Base mainnet
//   node scripts/stats.mjs --json     either, as JSON
//
// Reads web/src/chain/testnet.json (or base.json) for the addresses. Needs
// TESTNET_MNEMONIC in contracts/.env only to know which wallets are the
// project's own. On Base, the deployer and owner in base.json and any wallets
// listed in OWN_WALLETS (comma-separated, in contracts/.env) are the project's.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, formatUnits, http, parseAbiItem } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { base, baseSepolia } from "viem/chains";

const here = dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(join(here, "..", ".env"));
} catch {}
const MAINNET = process.argv.includes("--base");
const deployed = JSON.parse(readFileSync(join(here, `../../web/src/chain/${MAINNET ? "base" : "testnet"}.json`), "utf8"));
if (!deployed.stockUp) throw new Error("Nothing is deployed there yet.");
const client = MAINNET
  ? createPublicClient({ chain: base, transport: http(process.env.BASE_RPC || "https://base-rpc.publicnode.com") })
  : createPublicClient({
      chain: baseSepolia,
      transport: http(process.env.BASE_SEPOLIA_RPC || "https://base-sepolia-rpc.publicnode.com"),
    });

// The project's own wallets: every account the seeding scripts use.
const own = new Set();
if (process.env.TESTNET_MNEMONIC) {
  for (let i = 0; i < 40; i++) own.add(mnemonicToAccount(process.env.TESTNET_MNEMONIC, { addressIndex: i }).address.toLowerCase());
}
// On Base: the deployer, the owner and any wallets named in OWN_WALLETS.
for (const a of [deployed.deployer, deployed.owner, ...(process.env.OWN_WALLETS ?? "").split(",")]) {
  if (a && /^0x[0-9a-fA-F]{40}$/.test(a.trim())) own.add(a.trim().toLowerCase());
}
// And the guest wallets the browser checks made, which they write down.
try {
  for (const line of readFileSync(join(here, "../../web/e2e/test-wallets.txt"), "utf8").split("\n")) {
    if (/^0x[0-9a-fA-F]{40}/.test(line)) own.add(line.slice(0, 42).toLowerCase());
  }
} catch {}

// The block the contract was deployed in: the first with code at its address.
async function deployBlock(address) {
  let lo = 0n;
  let hi = await client.getBlockNumber();
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    // A public node keeps no state for old blocks; the contract was not there then either.
    const code = await client.getCode({ address, blockNumber: mid }).catch(() => "0x");
    if (code && code !== "0x") hi = mid;
    else lo = mid + 1n;
  }
  return lo;
}

async function logs(event, from, address = deployed.stockUp) {
  const to = await client.getBlockNumber();
  const out = [];
  for (let start = from; start <= to; start += 45_000n) {
    const end = start + 44_999n > to ? to : start + 44_999n;
    out.push(...(await client.getLogs({ address, event, fromBlock: start, toBlock: end })));
  }
  return out;
}

const from = deployed.startBlock ? BigInt(deployed.startBlock) : await deployBlock(deployed.stockUp);
const posted = await logs(
  parseAbiItem("event CallPosted(uint256 indexed callId, address indexed creator, address indexed stock, bytes32 video, string line)"),
  from,
);
const bought = await logs(
  parseAbiItem(
    "event Bought(uint256 indexed callId, address indexed buyer, address indexed creator, address stock, uint256 usdcIn, uint256 fee, uint256 stockOut)",
  ),
  from,
);
const closed = await logs(parseAbiItem("event CallClosed(uint256 indexed callId, address indexed creator, address indexed stock)"), from);
// The collectible cards, where they are deployed (from their own deploy block).
const cardLogs = deployed.cards
  ? await logs(
      parseAbiItem("event Collected(uint256 indexed callId, address indexed collector, address indexed creator, uint32 edition)"),
      deployed.startBlock ? BigInt(deployed.startBlock) : await deployBlock(deployed.cards),
      deployed.cards,
    )
  : [];

const isOwn = (a) => own.has(a.toLowerCase());
const usd = (logsList) => Number(formatUnits(logsList.reduce((s, l) => s + l.args.usdcIn, 0n), 6));
const split = (list, who) => ({ all: list.length, outside: list.filter((l) => !isOwn(who(l))).length });
const distinct = (list, who) => {
  const all = new Set(list.map((l) => who(l).toLowerCase()));
  return { all: all.size, outside: [...all].filter((a) => !own.has(a)).size };
};

const stats = {
  network: MAINNET ? "Base" : "Base Sepolia",
  contract: deployed.stockUp,
  fromBlock: Number(from),
  at: new Date().toISOString(),
  ownWalletsKnown: own.size > 0,
  calls: split(posted, (l) => l.args.creator),
  creators: distinct(posted, (l) => l.args.creator),
  callsClosed: closed.length,
  buys: split(bought, (l) => l.args.buyer),
  buyers: distinct(bought, (l) => l.args.buyer),
  dollars: { all: usd(bought), outside: usd(bought.filter((l) => !isOwn(l.args.buyer))) },
  buysThroughCreators: bought.filter((l) => l.args.callId !== 0n).length,
  cardsCollected: split(cardLogs, (l) => l.args.collector),
  collectors: distinct(cardLogs, (l) => l.args.collector),
};

if (process.argv.includes("--who")) {
  // Every wallet counted as not ours, and when it first acted.
  for (const l of [...posted, ...bought, ...cardLogs]) {
    const who = l.eventName === "CallPosted" ? l.args.creator : l.eventName === "Collected" ? l.args.collector : l.args.buyer;
    if (!isOwn(who)) console.log(l.eventName.padEnd(10), who, "block", l.blockNumber);
  }
}
if (process.argv.includes("--json")) console.log(JSON.stringify(stats, null, 2));
else {
  const line = (label, v) => console.log(`${label.padEnd(22)} ${v.all}${typeof v.outside === "number" ? `  (${v.outside} not ours)` : ""}`);
  console.log(`PopChing on ${stats.network}, contract ${stats.contract}, ${stats.at}`);
  line("Calls posted", stats.calls);
  line("Creators", stats.creators);
  console.log(`${"Calls closed".padEnd(22)} ${stats.callsClosed}`);
  line("Buys", stats.buys);
  line("Buyers", stats.buyers);
  console.log(`${"Dollars bought".padEnd(22)} $${stats.dollars.all.toFixed(2)}  ($${stats.dollars.outside.toFixed(2)} not ours)`);
  line("Cards collected", stats.cardsCollected);
  line("Collectors", stats.collectors);
  if (!stats.ownWalletsKnown) console.log("(TESTNET_MNEMONIC not set: the project's own wallets are not told apart)");
}
