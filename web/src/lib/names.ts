import { EXAMPLE_CREATORS, PRETEND_ACCOUNTS, TRIAL_WALLET } from "./chain";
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

type Person = { name: string; ring: string; face?: string };

const NAMED: [keyof typeof PRETEND_ACCOUNTS, Person][] = [
  ["buyer", { name: "Test buyer", ring: RINGS[2] }],
  ["owner", { name: "Owner", ring: RINGS[3] }],
];

const cap = (key: string) => key[0].toUpperCase() + key.slice(1);

const local = new Map<string, Person>([
  // The visitor, in trial mode. Screens that know the language say "You" in it (see useNames).
  [TRIAL_WALLET.toLowerCase(), { name: "You", ring: RINGS[1] }],
  ...NAMED.flatMap(([role, person]) => {
    const address = PRETEND_ACCOUNTS[role];
    return address ? [[address.toLowerCase(), person] as [string, Person]] : [];
  }),
  // The example creators: invented people, with a picture made by AI.
  ...Object.entries(EXAMPLE_CREATORS).map(
    ([key, address], i) =>
      [address.toLowerCase(), { name: cap(key), ring: RINGS[i % RINGS.length], face: `/people/${key}.webp` }] as [
        string,
        Person,
      ],
  ),
]);

/** A creator's picture, for the few wallets that have one. */
export function faceOf(address: string): string | undefined {
  return local.get(address.toLowerCase())?.face;
}

/**
 * A small silent copy of an example creator's clip, and its first clear
 * frame, for places that show several clips at once (see public/people/clips).
 */
export function previewOf(address: string): { video: string; still: string } | undefined {
  const face = faceOf(address);
  if (!face) return undefined;
  const at = face.replace("/people/", "/people/clips/").replace(/\.webp$/, "");
  return { video: `${at}.mp4`, still: `${at}.webp` };
}

/** True for the example creators a test chain is set up with. Their clips are made with AI. */
export function isExample(address: string): boolean {
  return !!local.get(address.toLowerCase())?.face;
}

/** True for the visitor's own stand-in wallet in trial mode. */
export function isTrialWallet(address: string): boolean {
  return address.toLowerCase() === TRIAL_WALLET.toLowerCase();
}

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
