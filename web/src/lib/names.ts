import { IS_LOCAL, LOCAL_ACCOUNTS } from "./chain";
import { shortAddress } from "./format";

/**
 * What to call a wallet.
 *
 * On the local chain the test wallets get names so the screens read like the
 * real thing. On Base a wallet is shown by its short address until name
 * lookup (Base names, Farcaster) is wired in.
 */

type Person = { name: string; seal: string };

const local = new Map<string, Person>(
  IS_LOCAL
    ? [
        [LOCAL_ACCOUNTS.creatorA.toLowerCase(), { name: "Aoi", seal: "青井" }],
        [LOCAL_ACCOUNTS.creatorB.toLowerCase(), { name: "Ren", seal: "蓮見" }],
        [LOCAL_ACCOUNTS.buyer.toLowerCase(), { name: "Test buyer", seal: "試買" }],
        [LOCAL_ACCOUNTS.owner.toLowerCase(), { name: "Owner", seal: "管理" }],
      ]
    : [],
);

export function nameOf(address: string): string {
  return local.get(address.toLowerCase())?.name ?? shortAddress(address);
}

/** Up to four characters for the wallet's seal. */
export function sealOf(address: string): string {
  return local.get(address.toLowerCase())?.seal ?? address.slice(2, 6).toUpperCase();
}
