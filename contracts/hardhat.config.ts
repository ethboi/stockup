import "@nomicfoundation/hardhat-toolbox-viem";
import { join } from "node:path";
import type { HardhatUserConfig } from "hardhat/config";

// Secrets for the public test network live in contracts/.env, which is not
// in the repository. See .env.example.
try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch {}

const mnemonic = process.env.TESTNET_MNEMONIC;

// Base mainnet. The deployer's key is Matt's to add to contracts/.env; nothing
// here ever sends from it unless a script is run with --network base.
const BASE_RPC = process.env.BASE_RPC || "https://mainnet.base.org";
const baseKey = process.env.BASE_DEPLOYER_KEY;

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "cancun",
      optimizer: { enabled: true, runs: 10_000 },
    },
  },
  networks: {
    hardhat: {
      // REHEARSE=1 makes the local node pass for the public test network, with
      // the same wallets, so a deployment can be tried before it is paid for.
      ...(process.env.REHEARSE && mnemonic
        ? { chainId: 84532, accounts: { mnemonic, count: 20, accountsBalance: "0" } }
        : {}),
    },
    // Without a key, scripts can only read from Base (deploy-base.ts then does a dry run).
    base: { url: BASE_RPC, chainId: 8453, accounts: baseKey ? [baseKey] : [] },
    ...(mnemonic
      ? {
          baseSepolia: {
            url: process.env.BASE_SEPOLIA_RPC ?? "https://sepolia.base.org",
            chainId: 84532,
            accounts: { mnemonic, count: 20 },
          },
        }
      : {}),
  },
};

export default config;
