import { PRETEND_ACCOUNTS } from "./chain";
import { shortAddress } from "./format";

/**
 * What to call a wallet, and what its picture looks like.
 *
 * On the test chains the stand-in creators get names so the screens read like
 * the real thing. On Base a wallet is shown by its short address until name
 * lookup (Base names, Farcaster) is wired in.
 */

/** The pairs of light a wallet's ring can be drawn in. */
const RINGS = [
  "linear-gradient(135deg, #ff3d8b, #ffa53d)",
  "linear-gradient(135deg, #3de8ff, #7a6bff)",
  "linear-gradient(135deg, #7dffb0, #3de8ff)",
  "linear-gradient(135deg, #ffa53d, #ffe45c)",
  "linear-gradient(135deg, #c98bff, #ff3d8b)",
];

type Person = { name: string; ring: string };

const NAMED: [keyof typeof PRETEND_ACCOUNTS, Person][] = [
  ["creatorA", { name: "Aoi", ring: RINGS[1] }],
  ["creatorB", { name: "Ren", ring: RINGS[0] }],
  ["buyer", { name: "Test buyer", ring: RINGS[2] }],
  ["owner", { name: "Owner", ring: RINGS[3] }],
];

const local = new Map<string, Person>(
  NAMED.flatMap(([role, person]) => {
    const address = PRETEND_ACCOUNTS[role];
    return address ? [[address.toLowerCase(), person] as [string, Person]] : [];
  }),
);

export function nameOf(address: string): string {
  return local.get(address.toLowerCase())?.name ?? shortAddress(address);
}

/** One letter for a named wallet, the first two characters of an address otherwise. */
export function initialOf(address: string): string {
  const person = local.get(address.toLowerCase());
  return person ? person.name[0].toUpperCase() : address.slice(2, 4).toUpperCase();
}

/** The ring a wallet's picture is drawn in: always the same for the same wallet. */
export function ringOf(address: string): string {
  const person = local.get(address.toLowerCase());
  if (person) return person.ring;
  const n = Number.parseInt(address.slice(2, 8), 16);
  return RINGS[(Number.isNaN(n) ? 0 : n) % RINGS.length];
}
