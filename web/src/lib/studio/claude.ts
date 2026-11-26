import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { artStyleById } from "./styles";

/**
 * Claude for the studio: it writes what a presenter says, suggests new
 * characters in a chosen art style, and draws the one picked as layered SVG
 * (the scene with the eyes open, a blink, three mouths), so the clip can move
 * the mouth with the voice. Scripts come from Claude Opus 5.5; suggestions and
 * drawings from Claude Fable 5.2, the strongest at drawing. Paid from the
 * project's own API credit, so every call counts against a daily budget.
 */

const WRITER = "claude-opus-5-5";
const ARTIST = "claude-fable-5-2";
// Dollars per token, input and output.
const PRICE: Record<string, [number, number]> = {
  [WRITER]: [4 / 1e6, 20 / 1e6],
  [ARTIST]: [8 / 1e6, 40 / 1e6],
};
const DAILY_BUDGET = Number(process.env.STUDIO_DAILY_USD ?? 15);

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
type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
function record(usage: Usage, model: string) {
  const [IN, OUT] = PRICE[model] ?? PRICE[ARTIST];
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
    model: WRITER,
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
  record(res.usage, WRITER);
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new StudioError("No scripts came back. Try again.");
  return res.parsed_output.scripts.map((s) => s.trim());
}

const VOICE_LIST = Object.entries(VOICES)
  .map(([id, what]) => `${id}: ${what}`)
  .join("; ");

const Concept = z.object({
  name: z.string().describe("A short original first name or nickname"),
  hook: z.string().describe("One line: who they are, with a specific, surprising detail"),
  look: z.string().describe("Two sentences on how they look: age, face, hair, clothes, one standout prop or feature, and the setting behind them"),
  persona: z.string().describe("Two sentences on how they talk and what makes them funny or memorable on camera"),
  voice: z.enum(voiceIds),
});
export type Concept = z.infer<typeof Concept>;
const Concepts = z.object({ characters: z.array(Concept).length(5) });

const SUGGEST = `You cast presenters for PopChing, an app of short vertical clips about stocks. Each presenter is an original, invented character who talks to camera about a stock the creator holds.

Suggest five characters for the art style given. Make them a mixed, surprising cast: different ages (teens to eighties), genders, backgrounds, jobs and moods, each with one specific, unexpected detail that makes them fun to watch. Avoid clichés and stereotypes: no tech bros, no wolf-of-wall-street suits, no cute mascots or talking animals, no cultural caricatures. Every character is invented, never a real person or an existing character from a film, show, game or comic. Pick each a voice from: ${VOICE_LIST}.`;

// Loose starting points, five picked at random for each cast, so two casts
// for the same style come out different.
const SPARKS = [
  "beekeeper", "ferry captain", "wedding DJ", "retired boxer", "museum night guard", "glassblower",
  "rally co-driver", "lighthouse electrician", "competitive birdwatcher", "school dinner cook", "tattoo artist",
  "submarine cook", "ice-rink zamboni driver", "puppet maker", "falconer", "street magician", "crossword setter",
  "hospital porter", "skate shop owner", "opera prompter", "mountain rescue volunteer", "florist", "locksmith",
  "darts champion", "bus driver on the night route", "vintage synth repairer", "allotment gardener", "jockey",
  "theatre stagehand", "karaoke bar owner", "film projectionist", "ski patroller", "comic shop owner",
  "harbour diver", "radio DJ at 4am", "pastry chef", "sailmaker", "chess hustler", "roller derby captain",
  "taxidermist", "astronomer", "drag racer", "bonsai grower", "pawnbroker", "ballet teacher", "storm chaser",
];
const sparks = () => [...SPARKS].sort(() => Math.random() - 0.5).slice(0, 5).join(", ");

/** Five characters to choose from, for a style. */
export async function suggestCharacters(styleId: string, avoid: string[] = [], idea = ""): Promise<Concept[]> {
  ready();
  const style = artStyleById(styleId);
  if (!style) throw new StudioError("Unknown style.", 400);
  if (!available()) throw new StudioError("Character drawing is resting for today. Pick one of the presenters.", 429);
  const res = await claude().beta.messages.parse({
    model: ARTIST,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Concepts) },
    system: SUGGEST,
    messages: [
      {
        role: "user",
        content: `Art style: ${style.label}: ${style.prompt}.${idea ? "" : `\n\nLoose starting points, use or ignore: ${sparks()}.`}${idea ? `\n\nThe creator's own idea, so make five different takes on it: """${idea.slice(0, 300)}"""` : ""}${avoid.length ? `\n\nAlready suggested, so make five quite different ones: ${avoid.slice(0, 15).join(", ")}.` : ""}`,
      },
    ],
  });
  record(res.usage, ARTIST);
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new StudioError("No characters came back. Try again.");
  return res.parsed_output.characters;
}

const Svg = z.string().describe('A complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"> document.');
const Drawing = z.object({
  ok: z.boolean().describe("false if the character had to be refused: a real person, an existing character, hateful, sexual or violent content"),
  note: z.string().describe("If ok is false, one plain sentence saying why, for the creator. Otherwise empty."),
  blurb: z.string().describe("Three to six words on how they talk"),
  accent: z.string().describe("A bright hex colour that suits them, for the caption's spoken word, like #9ae8ff"),
  body: Svg.describe("The whole picture: background and character, eyes open, but with NO mouth drawn (the face is bare where the mouth goes)"),
  eyesClosed: Svg.describe("Only the closed eyelids for a blink, drawn exactly over the open eyes, everything else transparent"),
  mouthClosed: Svg.describe("Only the closed mouth, everything else transparent"),
  mouthOpen: Svg.describe("Only the mouth half open, everything else transparent"),
  mouthWide: Svg.describe("Only the mouth wide open, everything else transparent"),
  scripts: z.array(z.string()).length(3),
});
type Drawing = z.infer<typeof Drawing>;
export type Character = Omit<Drawing, "ok" | "note"> & { name: string; persona: string; voice: string; eyesOpen: string };

const DRAW = `You are an illustrator who paints with SVG, making a presenter for a short vertical video, in layers so the app can move the mouth and blink.

The picture:
- Genuinely beautiful and true to the art style given. Use layered shapes, linear and radial gradients, soft shadows and highlights, and texture through SVG filters (feTurbulence, feDisplacementMap, feGaussianBlur, feColorMatrix, feComposite, feBlend) and patterns where the style calls for it. Detail matters.
- Head and shoulders, looking at the viewer. The face sits in the upper middle, between y=260 and y=760, centred near x=360. The bottom third (below y=820) will be covered by a chart and captions. The top 250 pixels carry the stock name, so keep that strip calm background.

The layers, each a complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280">, stacked exactly on top of each other:
- body: everything, eyes open, but no mouth: leave the skin plain where the mouth goes.
- eyesClosed: only the closed lids, painted over the open eyes in the same place and style, so swapping it in looks like a blink.
- mouthClosed, mouthOpen, mouthWide: only the mouth, in the same place and style, closed, half open (dark inside, a hint of teeth) and wide open.

Only plain drawing: path, circle, ellipse, rect, polygon, polyline, line, g, defs, linearGradient, radialGradient, stop, pattern, clipPath, mask, filter and fe* filter primitives (not feImage). No <image>, <use>, <text>, <style>, <script>, <foreignObject>, no event attributes, no external references or fonts; url() only to your own #ids. Keep the body under 30,000 characters and each small layer under 3,000.

Refuse (ok=false, with a note) if the character is a real person or an existing character from a film, show, game or comic, or hateful, sexual or violent.`;

/** Draws a chosen character in a style, with three scripts about the stock. */
export async function designCharacter(c: Concept, styleId: string, n: Numbers): Promise<Character> {
  ready();
  const style = artStyleById(styleId);
  if (!style) throw new StudioError("Unknown style.", 400);
  if (!available()) throw new StudioError("Character drawing is resting for today. Pick one of the presenters.", 429);
  const stream = claude().beta.messages.stream({
    model: ARTIST,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Drawing) },
    system: `${DRAW}\n\n${RULES}`,
    messages: [
      {
        role: "user",
        content: `Draw this presenter, then write three scripts in their voice.\n\nName: ${c.name}\nWho: ${c.hook}\nLook: ${c.look}\nHow they talk: ${c.persona}\n\nArt style: ${style.label}: ${style.prompt}.\n\n${describe(n)}`,
      },
    ],
  });
  const res = await stream.finalMessage();
  record(res.usage, ARTIST);
  if (res.stop_reason === "refusal") throw new StudioError("That character can't be made. Pick another.", 422);
  if (res.stop_reason === "max_tokens" || !res.parsed_output) throw new StudioError("The drawing came back unfinished. Try again.");
  const d = res.parsed_output;
  if (!d.ok) throw new StudioError(d.note || "That character can't be made. Pick another.", 422);
  return {
    name: c.name,
    persona: `${c.hook} ${c.persona}`,
    voice: c.voice,
    blurb: d.blurb,
    accent: d.accent,
    scripts: d.scripts,
    body: cleanSvg(d.body, 60_000),
    eyesOpen: EMPTY,
    eyesClosed: cleanSvg(d.eyesClosed),
    mouthClosed: cleanSvg(d.mouthClosed),
    mouthOpen: cleanSvg(d.mouthOpen),
    mouthWide: cleanSvg(d.mouthWide),
  };
}

/** A layer with nothing on it: drawn presenters keep their open eyes in the body. */
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"></svg>';

/**
 * Only plain drawing survives: the picture is shown to every viewer of the
 * clip, so nothing in it may run, load or link to anything.
 */
export function cleanSvg(svg: string, max = 12_000): string {
  const s = svg.trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>\s*$/i.test(s)) throw new StudioError("The drawing came back broken. Try again.");
  if (/<(script|foreignObject|image|feImage|iframe|use|a|style|text|textPath|animate\w*|set)\b/i.test(s)) throw new StudioError("The drawing came back with parts it may not use. Try again.");
  if (/\son\w+\s*=|javascript:|(href|src)\s*=|url\(\s*['"]?(?!#)/i.test(s)) throw new StudioError("The drawing came back with parts it may not use. Try again.");
  if (s.length > max) throw new StudioError("The drawing came back too big. Try again.");
  return s;
}
