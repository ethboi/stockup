/**
 * Runs the whole Stock Up story against live Base state without sending
 * anything: a creator buys a real stock token, posts a call, a separate buyer
 * buys through it with a real KyberSwap route, the creator sells, and the
 * same buy is tried again.
 *
 * It works by injecting contracts/sim/MainnetSim.sol at a made-up address
 * with an eth_call state override, and giving that address USDC the same way.
 *
 *   pnpm sim:mainnet            (NVDAc by default)
 *   STOCK=0x... pnpm sim:mainnet
 */
import hre from "hardhat";
import {
  createPublicClient,
  decodeErrorResult,
  encodeAbiParameters,
  formatUnits,
  getContractAddress,
  http,
  keccak256,
  parseUnits,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { base } from "viem/chains";

const RPC = process.env.BASE_RPC ?? "https://mainnet.base.org";
const USDC: Address = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const STOCK = (process.env.STOCK ?? "0xb20000000000000000000078ee7ce2fE4908108C") as Address; // NVDAc
const KYBER = "https://aggregator-api.kyberswap.com/base/api/v1";

// Made-up address the simulation contract is injected at.
const SIM: Address = "0x5700000000000000000000000000000000000c0d";
// USDC on Base keeps balances in a mapping at storage slot 9.
const USDC_BALANCE_SLOT = 9n;

const CREATOR_SPEND = parseUnits("20", 6);
const BUY_SPEND = parseUnits("5", 6);
const FEE = (BUY_SPEND * 100n) / 10_000n;

async function kyberRoute(tokenIn: Address, tokenOut: Address, amountIn: bigint, sender: Address, recipient: Address) {
  const headers = { "x-client-id": "local-sim", "content-type": "application/json" };
  const q = new URLSearchParams({ tokenIn, tokenOut, amountIn: amountIn.toString() });
  const quote = await fetch(`${KYBER}/routes?${q}`, { headers }).then((r) => r.json());
  if (quote.code !== 0) throw new Error(`KyberSwap quote failed: ${JSON.stringify(quote)}`);

  const built = await fetch(`${KYBER}/route/build`, {
    method: "POST",
    headers,
    body: JSON.stringify({ routeSummary: quote.data.routeSummary, sender, recipient, slippageTolerance: 100 }),
  }).then((r) => r.json());
  if (built.code !== 0) throw new Error(`KyberSwap build failed: ${JSON.stringify(built)}`);

  return {
    router: built.data.routerAddress as Address,
    data: built.data.data as Hex,
    amountOut: BigInt(built.data.amountOut),
  };
}

// ERC-8021 data suffix carrying PopChing's Builder Code (bc_peiycl5m).
const BUILDER_SUFFIX = "0x0b62635f70656979636c356d0080218021802180218021802180218021" as const;

async function main() {
  const client = createPublicClient({ chain: base, transport: http(RPC) });
  const sim = await hre.artifacts.readArtifact("MainnetSim");
  const stockUpArtifact = await hre.artifacts.readArtifact("StockUp");

  // With its nonce overridden to 1, the contracts the simulation creates
  // land at predictable addresses, which the swap route has to name.
  const stockUp = getContractAddress({ from: SIM, nonce: 1n });
  const buyer = getContractAddress({ from: SIM, nonce: 2n });

  const creatorRoute = await kyberRoute(USDC, STOCK, CREATOR_SPEND, SIM, SIM);
  const buyRoute = await kyberRoute(USDC, STOCK, BUY_SPEND - FEE, stockUp, buyer);
  const sellRoute = await kyberRoute(STOCK, USDC, (creatorRoute.amountOut * 95n) / 100n, SIM, SIM);
  if (creatorRoute.router !== buyRoute.router) throw new Error("routes use different routers");
  const sellRouteWithSuffix = `${sellRoute.data}${BUILDER_SUFFIX.slice(2)}` as Hex;

  const balanceSlot = keccak256(
    encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [SIM, USDC_BALANCE_SLOT]),
  );

  const { result } = await client.simulateContract({
    account: "0x0000000000000000000000000000000000000001",
    address: SIM,
    abi: sim.abi,
    functionName: "run",
    args: [
      {
        usdc: USDC,
        stock: STOCK,
        router: buyRoute.router,
        creatorSpend: CREATOR_SPEND,
        creatorRoute: creatorRoute.data,
        buySpend: BUY_SPEND,
        buyRoute: buyRoute.data,
        sellRouteWithSuffix,
      },
    ],
    stateOverride: [
      { address: SIM, code: sim.deployedBytecode as Hex, nonce: 1 },
      { address: USDC, stateDiff: [{ slot: balanceSlot, value: toHex(parseUnits("1000", 6), { size: 32 }) }] },
    ],
  });
  const r = result as any;

  let afterSaleError = "none";
  if (r.buyAfterSaleError && r.buyAfterSaleError !== "0x") {
    try {
      afterSaleError = decodeErrorResult({ abi: stockUpArtifact.abi, data: r.buyAfterSaleError }).errorName;
    } catch {
      afterSaleError = r.buyAfterSaleError;
    }
  }

  const symbol = await client.readContract({
    address: STOCK,
    abi: [{ name: "symbol", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }],
    functionName: "symbol",
  });

  const checks: [string, boolean][] = [
    ["Stock Up address matches the route's sender", r.stockUp.toLowerCase() === stockUp.toLowerCase()],
    ["Buyer address matches the route's recipient", r.buyer.toLowerCase() === buyer.toLowerCase()],
    ["Creator was paid exactly 1%", r.feePaid === FEE],
    ["Stock was delivered to the buyer", r.buyerStock > 0n],
    ["Buyer spent exactly the buy amount", r.buyerUsdcSpent === BUY_SPEND],
    ["Contract holds no USDC afterwards", r.contractUsdc === 0n],
    ["Contract holds no stock afterwards", r.contractStock === 0n],
    ["Buy fails after the creator sells", r.buyAfterSaleWentThrough === false && afterSaleError === "BelowFloor"],
    ["Call can be closed after the sale", r.closed === true],
    ["Sell route accepts trailing Builder Code suffix", r.sellWithSuffixOk === true],
  ];

  console.log(`Simulated on Base mainnet state via ${new URL(RPC).host}`);
  console.log(`Stock: ${symbol} (${STOCK}), router ${buyRoute.router}`);
  console.log(`Creator bought ${formatUnits(r.creatorStock, 8)} ${symbol} for $${formatUnits(CREATOR_SPEND, 6)}`);
  console.log(
    `Buyer paid $${formatUnits(r.buyerUsdcSpent, 6)} and received ${formatUnits(r.buyerStock, 8)} ${symbol}` +
      ` (KyberSwap quoted ${formatUnits(buyRoute.amountOut, 8)})`,
  );
  console.log(`Creator fee: $${formatUnits(r.feePaid, 6)}`);
  console.log(
    `Buy after the creator sold: ${r.buyAfterSaleWentThrough ? "WENT THROUGH" : `reverted (${afterSaleError})`}`,
  );
  console.log("");
  for (const [name, pass] of checks) console.log(`${pass ? "PASS" : "FAIL"}  ${name}`);

  if (checks.some(([, pass]) => !pass)) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
