import {
  createPublicClient,
  createWalletClient,
  erc20Abi,
  fallback,
  getAddress,
  http,
  isAddress,
  parseEther,
  parseUnits,
  type Hex,
} from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { guestDeskAbi } from "@/chain/abi";
import { chain, DESK, IS_TESTNET, RPC_URLS, USDC, USDC_DECIMALS } from "@/lib/chain";

/**
 * Gives a wallet what it needs to try the app on the public test network: a
 * little ETH for gas and $100 of stand-in dollars, from a sponsor wallet that
 * holds test funds only. It gives nothing to a wallet that already has both.
 *
 * On Base this route does not exist.
 */

const DOLLARS = parseUnits("100", USDC_DECIMALS);
/** Under this many stand-in dollars, a wallet is topped up. */
const DOLLAR_FLOOR = parseUnits("50", USDC_DECIMALS);
const DRIP = parseEther(process.env.GUEST_DRIP_ETH || "0.0001");

// How much gas a buy and its approval use, and how much a guest is set up for.
const GAS_FOR_A_BUY = 600_000n;
const GAS_FOR_A_VISIT = 4_000_000n;

const HOUR = 3_600_000;
const LIMITS = {
  perVisitorHour: 6,
  perWalletDay: 4,
  allHour: Number(process.env.GUEST_MAX_PER_HOUR || 150),
  /** A wallet asked for twice in this long is still waiting on the first. */
  cooldownMs: 15_000,
};

type Log = { byVisitor: Map<string, number[]>; byWallet: Map<string, number[]>; all: number[] };
// Kept on globalThis so it survives hot reloads in development.
const g = globalThis as unknown as { __popchingGuests?: Log };
const log: Log = (g.__popchingGuests ??= { byVisitor: new Map(), byWallet: new Map(), all: [] });

const within = (times: number[] | undefined, ms: number) => (times ?? []).filter((t) => Date.now() - t < ms);

function note(map: Map<string, number[]>, key: string, keepMs: number) {
  map.set(key, [...within(map.get(key), keepMs), Date.now()]);
}

const sorry = (error: string, status: number) => Response.json({ error }, { status });

const transport = () => fallback(RPC_URLS.map((url) => http(url)));

export async function POST(request: Request) {
  const key = process.env.GUEST_SPONSOR_KEY;
  if (!IS_TESTNET || !DESK) return new Response("Not found.", { status: 404 });
  if (!key) return sorry("Test funds are not set up on this site yet.", 503);

  const body = (await request.json().catch(() => null)) as { address?: string } | null;
  if (!body?.address || !isAddress(body.address)) return sorry("That is not a wallet address.", 400);
  const guest = getAddress(body.address);
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

  if (within(log.byWallet.get(guest), LIMITS.cooldownMs).length > 0) {
    return Response.json({ funded: false, waiting: true });
  }
  if (
    within(log.byVisitor.get(visitor), HOUR).length >= LIMITS.perVisitorHour ||
    within(log.byWallet.get(guest), 24 * HOUR).length >= LIMITS.perWalletDay ||
    within(log.all, HOUR).length >= LIMITS.allHour
  ) {
    return sorry("Test funds have been handed out a lot just now. Try again in a while.", 429);
  }

  try {
    const reader = createPublicClient({ chain, transport: transport() });
    const [gasPrice, eth, dollars] = await Promise.all([
      reader.getGasPrice(),
      reader.getBalance({ address: guest }),
      reader.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [guest] }),
    ]);

    const needsGas = eth < gasPrice * GAS_FOR_A_BUY;
    const needsDollars = dollars < DOLLAR_FLOOR;
    if (!needsGas && !needsDollars) return Response.json({ funded: false });

    // Gas costs move, so the amount follows them, within sane bounds.
    const gas = needsGas ? clamp(gasPrice * GAS_FOR_A_VISIT, DRIP, DRIP * 20n) : 0n;
    const sponsor = privateKeyToAccount(key as Hex, { nonceManager });
    if (needsGas && (await reader.getBalance({ address: sponsor.address })) < gas * 2n) {
      return sorry("Test funds have run out for now.", 503);
    }

    const wallet = createWalletClient({ account: sponsor, chain, transport: transport() });
    const send = () =>
      wallet.writeContract({
        address: DESK!,
        abi: guestDeskAbi,
        functionName: "welcome",
        args: [guest, needsDollars ? DOLLARS : 0n],
        value: gas,
      });

    let hash: Hex;
    try {
      hash = await send();
    } catch (err) {
      // Another copy of the site may have used the sponsor's next number first.
      if (!/nonce|already known|underpriced/i.test(String(err))) throw err;
      nonceManager.reset({ address: sponsor.address, chainId: chain.id });
      hash = await send();
    }

    note(log.byVisitor, visitor, HOUR);
    note(log.byWallet, guest, 24 * HOUR);
    log.all = [...within(log.all, HOUR), Date.now()];
    return Response.json({ funded: true, hash, dollars: needsDollars ? 100 : 0, gas: needsGas });
  } catch (err) {
    console.error("guest funding failed", err);
    return sorry("Test funds could not be sent. Try again in a moment.", 502);
  }
}

function clamp(n: bigint, low: bigint, high: bigint): bigint {
  return n < low ? low : n > high ? high : n;
}
