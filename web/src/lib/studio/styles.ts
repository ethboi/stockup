/**
 * The looks a drawn presenter can have. Named by what they look like, not
 * after any studio, show or game.
 */
export type ArtStyle = {
  id: string;
  label: string;
  /** A few words under the label. */
  blurb: string;
  /** What the illustrator is told. */
  prompt: string;
  /** Two colours for the picker's swatch. */
  swatch: [string, string];
};

export const ART_STYLES: ArtStyle[] = [
  {
    id: "anime",
    label: "Anime film",
    blurb: "Cel shading, painted backgrounds",
    prompt:
      "a frame from a hand-drawn Japanese animated feature film: clean confident line art, two-tone cel shading, expressive eyes, warm natural light and a lush hand-painted background with depth and atmosphere",
    swatch: ["#7cc4ff", "#ffd08a"],
  },
  {
    id: "painted",
    label: "Painted animation",
    blurb: "Brush strokes, dramatic light",
    prompt:
      "painted 3D animation with visible brush-stroke textures, like a hand-painted animated series: painterly shapes, a strong warm key light and a cool rim light, brush strokes and canvas grain on every surface, moody saturated colour, cinematic",
    swatch: ["#3a2d6b", "#ff8a3d"],
  },
  {
    id: "poster",
    label: "Crime poster",
    blurb: "Ink outlines, halftone, sunset",
    prompt:
      "a bold crime-game loading-screen poster: thick black ink outlines, flat saturated colour blocks, hard cel shadows, high contrast, halftone dot shading, a city behind them at sunset in hot orange, pink and purple",
    swatch: ["#ff4fa3", "#ffb03a"],
  },
  {
    id: "neon",
    label: "Neon cyberpunk",
    blurb: "Night city, neon rim light",
    prompt:
      "a cyberpunk illustration: a dark rainy night city, glowing magenta and cyan neon rim light on the character, wet reflections, a little haze and scanline glitch, sharp stylish shapes",
    swatch: ["#ff2bd6", "#20e3ff"],
  },
  {
    id: "manga",
    label: "Manga ink",
    blurb: "Black ink, screentone, one colour",
    prompt:
      "a manga panel: confident black ink lines with varied weight, screentone dot shading, speed lines or a simple inked background, black and white with one bold accent colour",
    swatch: ["#111114", "#e5484d"],
  },
  {
    id: "clay",
    label: "Clay toy",
    blurb: "Soft clay, studio light",
    prompt:
      "a stop-motion clay figure: soft rounded sculpted forms, subtle thumbprint texture, soft studio lighting with gentle shadows, a small handmade set behind them in pastel colours",
    swatch: ["#ffb3a1", "#9fd8c8"],
  },
];

export const artStyleById = (id: string) => ART_STYLES.find((s) => s.id === id);
