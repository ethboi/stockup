/** What a creator is told when a video cannot be stored. */
export const VIDEO_MESSAGES = {
  empty: "No video was sent.",
  "too-big": "That video is too big. The limit is 40 MB.",
  "not-video": "That file is not an MP4, MOV or WebM video.",
  "not-found": "The video did not arrive. Try adding it again.",
  "wrong-hash": "The video changed on the way. Try adding it again.",
} as const;
