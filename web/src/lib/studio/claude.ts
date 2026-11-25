import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

/**
 * Claude for the studio: it writes what a presenter says, and it designs new
 * cartoon presenters from a description. It draws them as layered vector
 * pictures (the body, eyes open and shut, three mouths), so the clip can move
 * the mouth with the voice and blink. Paid from the project's own API credit,
 * so every call is counted against a daily budget.
 */

const MODEL = "claude-opus-5-5";
// Claude Opus 5.5, dollars per token.
const IN = 4 / 1e6;
const OUT = 20 / 1e6;
const DAILY_BUDGET = Number(process.env.STUDIO_DAILY_USD ?? 5);

export const VOICES = {
  af_heart: "American woman, warm",
  af_bella: "American woman, bright",
  af_nicole: "American woman, soft and breathy",
  af_sky: "American woman, light",
  am_michael: "American man, confident",
  am_fenrir: "American man, deep",
  am_puck: "American man, playful",
  am_echo: "American man, even",
  am_onyx: "American man, low and gravelly",
  bf_emma: "British woman, crisp",
  bf_isabella: "British woman, polished",
  bm_george: "British man, older, measured",
  bm_lewis: "British man, dry",
} as const;
type Voice = keyof typeof VOICES;
const voiceIds = Object.keys(VOICES) as [Voice, ...Voice[]];

const g = globalThis as unknown as { __studioSpend?: { day: string; usd: number } };
const today = () => new Date().toISOString().slice(0, 10);

/** What has been spent today on this server instance, in dollars. */
function spent(): number {
  const s = g.__studioSpend;
  return s && s.day === today() ? s.usd : 0;
}
function record(usage: Anthropic.Usage) {
  const usd = (usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0)) * IN + usage.output_tokens * OUT;
  g.__studioSpend = { day: today(), usd: spent() + usd };
}

export class StudioError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

function ready() {
  if (!process.env.ANTHROPIC_API_KEY) throw new StudioError("Claude isn't switched on here yet. Use the ideas below for now.", 503);
}

export function available(): boolean {
  return !!process.env.ANTHROPIC_API_KEY && spent() < DAILY_BUDGET;
}

let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

export type Numbers = {
  ticker: string;
  name: string;
  price: number;
  change: number;
  fiveDay: number | null;
};

const RULES = `PopChing is an app where creators post short vertical clips about a stock they hold, and viewers buy the stock through the clip. The creator's link only works while their wallet holds the stock; if they sell, the link closes. Clips made with an AI presenter are labelled as AI.

Rules for anything a presenter says:
- It is entertainment with real numbers, never advice. No promised or guaranteed returns, no "can't lose", no price targets, no "to the moon", no urging people to buy now.
- Use only the numbers given. Do not invent news, earnings, products or facts about the company.
- Say plainly that the creator holds the stock, and somewhere that the link stops working if they sell.
- Spoken English, short sentences, said aloud in 10 to 16 seconds: 25 to 45 words. Numbers written as words a speech engine reads well ("five point two percent", "a hundred and forty dollars").
- No links, hashtags, emoji or stage directions.`;

function describe(n: Numbers) {
  const pct = (v: number) => `${v >= 0 ? "up" : "down"} ${Math.abs(v).toFixed(1)}%`;
  return `Stock: ${n.name} (${n.ticker}). Price per share: $${n.price.toFixed(2)}. Today: ${pct(n.change)}.${
    n.fiveDay === null ? "" : ` Last five days: ${pct(n.fiveDay)}.`
  }`;
}

const Scripts = z.object({ scripts: z.array(z.string()).length(3) });

/** Three scripts in a presenter's voice. */
export async function writeScripts(persona: string, n: Numbers): Promise<string[]> {
  ready();
  if (!available()) throw new StudioError("The script writer is resting for today. Try the ideas below.", 429);
  const res = await claude().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(Scripts) },
    system: RULES,
    messages: [
      {
        role: "user",
        content: `Write three different scripts for this presenter, each a different angle, each clearly in their voice and funny or memorable where it fits.\n\nPresenter: ${persona}\n\n${describe(n)}`,
      },
    ],
  });
  record(res.usage);
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new StudioError("No scripts came back. Try again.");
  return res.parsed_output.scripts.map((s) => s.trim());
}

const Svg = z.string().describe("A complete <svg> document with viewBox=\"0 0 720 1280\".");
const Character = z.object({
  ok: z.boolean().describe("false if the description had to be refused: a real person, a brand mascot, hateful, sexual or violent content"),
  note: z.string().describe("If ok is false, one plain sentence saying why, for the creator. Otherwise empty."),
  name: z.string().describe("A short first name or nickname, original"),
  blurb: z.string().describe("Three to six words on how they talk"),
  persona: z.string().describe("Two sentences on who they are and how they talk, for writing their lines later"),
  voice: z.enum(voiceIds),
  accent: z.string().describe("A bright hex colour that suits them, for the caption's spoken word, like #9ae8ff"),
  body: Svg.describe("The whole scene: a full-bleed background and the character, with the face drawn but NO eyes and NO mouth"),
  eyesOpen: Svg.describe("Only the open eyes, everything else transparent"),
  eyesClosed: Svg.describe("Only the closed eyes (a blink), everything else transparent"),
  mouthClosed: Svg.describe("Only the closed mouth, everything else transparent"),
  mouthOpen: Svg.describe("Only the mouth half open, everything else transparent"),
  mouthWide: Svg.describe("Only the mouth wide open, everything else transparent"),
  scripts: z.array(z.string()).length(3),
});
export type Character = z.infer<typeof Character>;

const DRAW = `You design original cartoon presenters for short vertical videos, drawn as layered SVG so the app can animate them.

Drawing rules:
- Every layer is a complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"> document. The layers are stacked exactly on top of each other: body, then eyes, then mouth. Eyes and mouth must sit in the right place on the face in the body layer.
- The head is large and sits in the upper middle: the face between y=260 and y=760, centred around x=360. The bottom third of the frame (below y=820) is covered by a chart and captions, so keep the face above it; the body can continue below.
- The body layer fills the whole frame with a background (a simple room, colour field or setting that suits the character). The top 250 pixels carry the stock name and price, so keep that strip plain background with no objects or detail.
- Bold, clean cartoon style: flat fills, a few gradients at most, thick dark outlines, expressive and appealing. Make it look good and characterful, not clip art.
- Plain SVG shapes only: path, circle, ellipse, rect, polygon, line, g, defs, linearGradient, radialGradient. No <script>, no <image>, no <foreignObject>, no <text>, no event attributes, no external references or fonts.
- Mouth layers: the three mouths share the same centre; closed is a line or small shape, open shows a dark inside, wide is clearly bigger. Eyes closed are curved lids where the open eyes were.
- Keep each layer compact: under 6,000 characters for the body, under 1,500 for each eye or mouth layer.

Refuse (ok=false, with a note) if asked to depict a real person, a real company's mascot or a trademarked character, or anything hateful, sexual or violent. You may instead make an original character "inspired by" a type of person (a tired trader, a nan who loves tech stocks).`;

/** A new cartoon presenter from a description, with three scripts about the stock. */
export async function designCharacter(description: string, n: Numbers): Promise<Character> {
  ready();
  if (!available()) throw new StudioError("Character drawing is resting for today. Pick one of the presenters.", 429);
  const stream = claude().messages.stream({
    model: MODEL,
    max_tokens: 32000,
    output_config: { effort: "medium", format: zodOutputFormat(Character) },
    system: `${DRAW}\n\n${RULES}`,
    messages: [
      {
        role: "user",
        content: `Design this presenter, then write three scripts in their voice.\n\nThe creator's description: """${description.slice(0, 400)}"""\n\n${describe(n)}`,
      },
    ],
  });
  const res = await stream.finalMessage();
  record(res.usage);
  if (res.stop_reason === "refusal") throw new StudioError("That character can't be made. Try describing someone original.", 422);
  if (res.stop_reason === "max_tokens" || !res.parsed_output) throw new StudioError("The drawing came back unfinished. Try again.");
  const c = res.parsed_output;
  if (!c.ok) throw new StudioError(c.note || "That character can't be made. Try describing someone original.", 422);
  for (const key of ["body", "eyesOpen", "eyesClosed", "mouthClosed", "mouthOpen", "mouthWide"] as const) c[key] = cleanSvg(c[key]);
  return c;
}

/**
 * Only plain drawing survives: the picture is shown to every viewer of the
 * clip, so nothing in it may run, load or link to anything.
 */
export function cleanSvg(svg: string): string {
  const s = svg.trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>\s*$/i.test(s)) throw new StudioError("The drawing came back broken. Try again.");
  if (/<(script|foreignObject|image|iframe|use|a|style|text|animate\w*|set)\b/i.test(s)) throw new StudioError("The drawing came back with parts it may not use. Try again.");
  if (/\son\w+\s*=|javascript:|(href|src)\s*=|url\(\s*['"]?(?!#)/i.test(s)) throw new StudioError("The drawing came back with parts it may not use. Try again.");
  if (s.length > 40_000) throw new StudioError("The drawing came back too big. Try again.");
  return s;
}
