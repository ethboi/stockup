/**
 * Ready-made AI presenters a creator can post through instead of filming
 * themselves. Each is an invented person with a look, a voice and a way of
 * talking. Every clip made with one says on it that it was made with AI.
 */

export type Style = "dry" | "hype" | "calm" | "warm" | "deadpan" | "sharp";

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
};

export const PRESENTERS: Presenter[] = [
  { id: "aoi", name: "Aoi", picture: "/people/studio/aoi.webp", voice: "af_heart", style: "dry", accent: "#9ae8ff", blurb: "Dry, quick, a bit smug" },
  { id: "leo", name: "Leo", picture: "/people/studio/leo.webp", voice: "am_michael", style: "hype", accent: "#fff59a", blurb: "Loud and very sure" },
  { id: "kenji", name: "Kenji", picture: "/people/studio/kenji.webp", voice: "am_fenrir", style: "calm", accent: "#b39aff", blurb: "Calm, numbers first" },
  { id: "maya", name: "Maya", picture: "/people/studio/maya.webp", voice: "af_bella", style: "warm", accent: "#ff9ad5", blurb: "Friendly, explains it" },
  { id: "ren", name: "Ren", picture: "/people/studio/ren.webp", voice: "am_puck", style: "deadpan", accent: "#9ae8ff", blurb: "Deadpan jokes" },
  { id: "sofia", name: "Sofia", picture: "/people/studio/sofia.webp", voice: "bf_emma", style: "sharp", accent: "#fff59a", blurb: "Straight to the point" },
];

export const presenterById = (id: string) => PRESENTERS.find((p) => p.id === id);
