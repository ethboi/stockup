// Tops up a wallet on Base Sepolia from Coinbase's developer faucet, once.
//
//   node scripts/faucet.mjs                 tops the deployer up to 0.012 ETH
//   node scripts/faucet.mjs 0.02            ...to 0.02 ETH
//   node scripts/faucet.mjs 0.02 0xabc...   ...for another address
//
// Needs CDP_API_KEY_ID and CDP_API_KEY_SECRET in contracts/.env (a Secret API
// key from portal.cdp.coinbase.com), and TESTNET_MNEMONIC for the deployer.
// To keep wallets topped up all the time, see faucet-keeper.mjs.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEther } from "viem";
import { mnemonicToAccount } from "viem/accounts";

process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), "..", ".env"));
const { topUp } = await import("./faucet-lib.mjs");

const want = parseEther(process.argv[2] ?? "0.012");
const address = process.argv[3] ?? mnemonicToAccount(process.env.TESTNET_MNEMONIC).address;
await topUp(address, want);
