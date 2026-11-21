"use client";

import { createPublicClient, createWalletClient, fallback, http, numberToHex, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { chain, RPC_URLS } from "./chain";

/**
 * A guest wallet for the public test network.
 *
 * It is a key made in the visitor's own browser and kept in that browser's
 * storage, so anyone can try a buy with no wallet app and no sign-up. It only
 * ever holds test funds. It is never offered on Base.
 */
const KEY = "popching.guest";

let memory: Hex | null = null;

function readKey(): Hex | null {
  if (memory) return memory;
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && /^0x[0-9a-f]{64}$/.test(stored)) memory = stored as Hex;
  } catch {}
  return memory;
}

let account: PrivateKeyAccount | null = null;

/** The guest wallet, made on first use. */
export function guestAccount(): PrivateKeyAccount {
  if (account) return account;
  let key = readKey();
  if (!key) {
    key = generatePrivateKey();
    memory = key;
    try {
      localStorage.setItem(KEY, key);
    } catch {} // a browser that refuses storage keeps the wallet until the tab closes
  }
  account = privateKeyToAccount(key);
  return account;
}

/** The guest wallet's address if this browser already has one. Never makes one. */
export function guestAddress(): Address | null {
  if (typeof window === "undefined") return null;
  if (account) return account.address;
  return readKey() ? guestAccount().address : null;
}

const transport = () => fallback(RPC_URLS.map((url) => http(url)));

type Call = { method: string; params?: unknown };
type TxRequest = { to?: Address; data?: Hex; value?: Hex; gas?: Hex };

/**
 * What a wallet app would be: answers for the guest's address, signs what it
 * is asked to send with the key in this browser, and passes reads on to the
 * chain.
 */
export const guestProvider = {
  async request({ method, params }: Call): Promise<unknown> {
    if (method === "eth_chainId") return numberToHex(chain.id);
    if (method === "wallet_switchEthereumChain") return null;

    const me = guestAccount();
    if (method === "eth_accounts" || method === "eth_requestAccounts") return [me.address];

    if (method === "eth_sendTransaction") {
      const [tx] = params as [TxRequest];
      const wallet = createWalletClient({ account: me, chain, transport: transport() });
      return wallet.sendTransaction({
        to: tx.to,
        data: tx.data,
        value: tx.value ? BigInt(tx.value) : undefined,
        gas: tx.gas ? BigInt(tx.gas) : undefined,
      });
    }

    if (method === "personal_sign") {
      const [message] = params as [Hex];
      return me.signMessage({ message: { raw: message } });
    }

    const reader = createPublicClient({ chain, transport: transport() });
    return reader.request({ method, params } as never);
  },
};
