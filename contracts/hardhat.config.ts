import "@nomicfoundation/hardhat-toolbox-viem";
import { join } from "node:path";
import type { HardhatUserConfig } from "hardhat/config";

// Secrets for the public test network live in contracts/.env, which is not
// in the repository. See .env.example.
try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch {}

const mnemonic = process.env.TESTNET_MNEMONIC;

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
