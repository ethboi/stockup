/**
 * Ready-made AI presenters a creator can post through instead of filming
 * themselves. Each is an invented person with a look, a voice and a way of
 * talking. Every clip made with one says on it that it was made with AI.
 */

export type Style = "dry" | "hype" | "calm" | "warm" | "deadpan" | "sharp";

/** A drawn presenter's layers, each a full-frame SVG (see claude.ts). */
export type Layers = {
  body: string;
  eyesOpen: string;
  eyesClosed: string;
  mouthClosed: string;
  mouthOpen: string;
  mouthWide: string;
};

export type Presenter = {
  id: string;
  name: string;
  picture: string;
  /** Voice in the in-browser speech engine (Kokoro). */
  voice: string;
  style: Style;
  /** Colour of the word being said in the captions. */
  accent: string;
  blurb: string;
  /** Who they are and how they talk, for Claude writing their lines. */
  persona: string;
  /** Set for a presenter Claude drew: the layers that move. */
  svg?: Layers;
};

export const PRESENTERS: Presenter[] = [
  { id: "aoi", name: "Aoi", picture: "/people/studio/aoi.webp", voice: "af_heart", style: "dry", accent: "#9ae8ff", blurb: "Dry, quick, a bit smug", persona: "A 26-year-old developer who trades from her desk at night. Dry, quick, faintly smug, allergic to hype." },
  { id: "leo", name: "Leo", picture: "/people/studio/leo.webp", voice: "am_michael", style: "hype", accent: "#fff59a", blurb: "Loud and very sure", persona: "A gym-and-gaming streamer who gets loud about anything he owns. All energy, big claims about himself, never about returns." },
  { id: "kenji", name: "Kenji", picture: "/people/studio/kenji.webp", voice: "am_fenrir", style: "calm", accent: "#b39aff", blurb: "Calm, numbers first", persona: "A retired carpenter in his sixties who reads annual reports for fun. Calm, slow, numbers first, the odd woodworking metaphor." },
  { id: "maya", name: "Maya", picture: "/people/studio/maya.webp", voice: "af_bella", style: "warm", accent: "#ff9ad5", blurb: "Friendly, explains it", persona: "A cheerful student who explains things like she is telling a friend. Warm, curious, a bit self-deprecating." },
  { id: "ren", name: "Ren", picture: "/people/studio/ren.webp", voice: "am_puck", style: "deadpan", accent: "#9ae8ff", blurb: "Deadpan jokes", persona: "A deadpan office worker in his thirties. Says everything flatly, undercuts himself, dry jokes." },
  { id: "sofia", name: "Sofia", picture: "/people/studio/sofia.webp", voice: "bf_emma", style: "sharp", accent: "#fff59a", blurb: "Straight to the point", persona: "A no-nonsense consultant in her forties. Short sentences, straight to the point, slightly impatient." },
];

export const presenterById = (id: string) => PRESENTERS.find((p) => p.id === id);
