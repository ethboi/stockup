/**
 * Turns a presenter, a script and a stock into a short vertical video, in the
 * browser. Everything is drawn on a canvas and recorded with the voice and the
 * music as it plays, so a 15 second clip takes about 15 seconds to make and
 * costs nothing. The clip says on it that it was made with AI.
 */

import type { Candle } from "@/lib/types";

export const W = 720;
export const H = 1280;
const FPS = 30;

/** A drawn presenter in layers, each the full frame, already loaded. */
export type Puppet = {
  body: HTMLImageElement;
  eyesOpen: HTMLImageElement;
  eyesClosed: HTMLImageElement;
  mouthClosed: HTMLImageElement;
  mouthOpen: HTMLImageElement;
  mouthWide: HTMLImageElement;
};

export type Scene = {
  /** The presenter's picture, already loaded. For a drawn presenter, its body layer. */
  picture: HTMLImageElement;
  /** A drawn presenter whose mouth and eyes move. */
  puppet?: Puppet;
  presenter: string;
  ticker: string;
  name: string;
  /** Price of one share, in dollars. */
  price: number;
  /** 24-hour change, in percent. */
  change: number;
  candles: Candle[];
  script: string;
  /** The spoken script, or null for captions over music only. */
  voice: AudioBuffer | null;
  music: boolean;
  /** The presenter's own colour, for the caption's current word. */
  accent: string;
  /** Font family to draw text in. */
  font: string;
};

type Word = { text: string; start: number; end: number };

const END_CARD = 2.2; // seconds of "buy through this clip" at the end
const LEAD = 0.35; // a breath before the voice starts

/**
 * When each word is said. Speech engines here give no timings, so the time is
 * shared out by the length of each word, with a little extra after commas and
 * full stops, which is close enough for captions.
 */
export function timeWords(script: string, spoken: number): Word[] {
  const words = script.split(/\s+/).filter(Boolean);
  const weight = (w: string) => w.replace(/[^\p{L}\p{N}$%]/gu, "").length + 2 + (/[.!?]$/.test(w) ? 4 : /[,;:]$/.test(w) ? 2 : 0);
  const total = words.reduce((s, w) => s + weight(w), 0) || 1;
  let at = 0;
  return words.map((text) => {
    const len = (weight(text) / total) * spoken;
    const word = { text, start: at, end: at + len };
    at += len;
    return word;
  });
}

/** Caption lines of a few words, shown one after another. */
function chunk(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let cur: Word[] = [];
  let chars = 0;
  for (const w of words) {
    cur.push(w);
    chars += w.text.length + 1;
    if (chars > 16 || /[.!?,]$/.test(w.text)) {
      out.push(cur);
      cur = [];
      chars = 0;
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function holo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, "#ff9ad5");
  g.addColorStop(0.38, "#9ae8ff");
  g.addColorStop(0.62, "#fff59a");
  g.addColorStop(1, "#b39aff");
  return g;
}

const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: n >= 1000 ? 0 : 2 })}`;

/** Draws one frame at `t` seconds. `level` is how loud the voice is right now, 0 to 1. */
export function drawFrame(ctx: CanvasRenderingContext2D, s: Scene, words: Word[], duration: number, t: number, level: number) {
  const { picture, puppet } = s;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  // The presenter: a slow push in, and a small lift while speaking.
  const zoom = 1.04 + 0.06 * (t / duration) + level * 0.012;
  const scale = Math.max(W / picture.width, H / picture.height) * zoom;
  const pw = picture.width * scale;
  const ph = picture.height * scale;
  const sway = Math.sin(t * 0.9) * 6;
  if (puppet) {
    // A drawn presenter: the layers line up frame for frame. The mouth opens
    // with the voice; the eyes blink every few seconds.
    ctx.save();
    const bob = Math.sin(t * 2.1) * 6 + level * 10;
    const grow = 1 + 0.03 * (t / duration);
    ctx.translate(W / 2, H / 2);
    ctx.scale(grow, grow);
    ctx.rotate(Math.sin(t * 0.8) * 0.012);
    ctx.translate(-W / 2, -H / 2 - bob);
    ctx.drawImage(puppet.body, 0, 0, W, H);
    const blink = (t + 0.7) % 3.4 < 0.13;
    ctx.drawImage(blink ? puppet.eyesClosed : puppet.eyesOpen, 0, 0, W, H);
    const mouth = level < 0.12 ? puppet.mouthClosed : level < 0.42 ? puppet.mouthOpen : puppet.mouthWide;
    ctx.drawImage(mouth, 0, 0, W, H);
    ctx.restore();
  } else ctx.drawImage(picture, (W - pw) / 2 + sway, (H - ph) / 2 - level * 8 - 30, pw, ph);

  // Shade top and bottom so the text reads on any picture.
  const top = ctx.createLinearGradient(0, 0, 0, 360);
  top.addColorStop(0, "rgba(0,0,0,.62)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 360);
  const bottom = ctx.createLinearGradient(0, H - 620, 0, H);
  bottom.addColorStop(0, "rgba(0,0,0,0)");
  bottom.addColorStop(1, "rgba(0,0,0,.78)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, H - 620, W, 620);

  const f = (weight: number, size: number) => `${weight} ${size}px ${s.font}`;

  // The label every made-up clip carries.
  ctx.font = f(700, 24);
  const label = `Made with AI: ${s.presenter}`;
  const lw = ctx.measureText(label).width + 36;
  roundRect(ctx, 32, 40, lw, 46, 23);
  ctx.fillStyle = "rgba(0,0,0,.55)";
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 50, 64);

  // The stock, sliding in.
  const inT = ease(t / 0.6);
  ctx.globalAlpha = inT;
  ctx.translate(0, (1 - inT) * -20);
  ctx.textBaseline = "alphabetic";
  ctx.font = f(800, 76);
  ctx.fillStyle = "#fff";
  ctx.fillText(s.ticker, 32, 180);
  const tw = ctx.measureText(s.ticker).width;
  ctx.font = f(600, 30);
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.fillText(s.name, 32, 224);
  ctx.font = f(700, 40);
  ctx.fillStyle = "#fff";
  ctx.fillText(money(s.price), 32 + tw + 24, 178);
  const pw2 = ctx.measureText(money(s.price)).width;
  const up = s.change >= 0;
  ctx.fillStyle = up ? "#4ade9b" : "#ff7a7a";
  ctx.font = f(700, 30);
  ctx.fillText(`${up ? "▲" : "▼"} ${Math.abs(s.change).toFixed(1)}%`, 32 + tw + 24 + pw2 + 16, 177);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // The chart, drawn out over the first part of the clip.
  const closes = s.candles.slice(-120).map((c) => c[4]);
  if (closes.length > 2) {
    const cx = 32;
    const cy = H - 520;
    const cw = W - 64;
    const ch = 170;
    // In after the title, and out again under the end card.
    const chartIn = ease((t - 0.4) / 0.5) * (1 - ease((t - (duration - END_CARD)) / 0.35));
    ctx.globalAlpha = chartIn;
    roundRect(ctx, cx, cy, cw, ch, 26);
    ctx.fillStyle = "rgba(10,10,14,.55)";
    ctx.fill();
    const hi = Math.max(...closes);
    const lo = Math.min(...closes);
    const span = hi - lo || 1;
    const drawn = ease((t - 0.5) / Math.max(1, duration * 0.45));
    const n = Math.max(2, Math.floor(closes.length * drawn));
    const px = (i: number) => cx + 22 + (i / (closes.length - 1)) * (cw - 44);
    const py = (v: number) => cy + 56 + (1 - (v - lo) / span) * (ch - 80);
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = holo(ctx, cx, cy, cw);
    ctx.beginPath();
    for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, px(i), py(closes[i]));
    ctx.stroke();
    const pulse = 9 + Math.sin(t * 6) * 3;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(px(n - 1), py(closes[n - 1]), pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = f(600, 22);
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Last 5 days", cx + 22, cy + 38);
    ctx.globalAlpha = 1;
  }

  // Captions, a few words at a time, the word being said in the presenter's colour.
  const said = t - LEAD;
  const lines = chunk(words);
  const line = lines.find((l) => said >= l[0].start - 0.05 && said < l[l.length - 1].end + 0.15);
  if (line && t < duration - END_CARD + 0.2) {
    ctx.font = f(800, 58);
    ctx.textBaseline = "middle";
    const space = ctx.measureText(" ").width;
    const widths = line.map((w) => ctx.measureText(w.text).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (line.length - 1);
    let x = (W - total) / 2;
    const y = H - 270;
    line.forEach((w, i) => {
      const now = said >= w.start && said < w.end;
      ctx.lineWidth = 10;
      ctx.strokeStyle = "rgba(0,0,0,.85)";
      ctx.strokeText(w.text, x, y);
      ctx.fillStyle = now ? s.accent : "#fff";
      ctx.fillText(w.text, x, y);
      x += widths[i] + space;
    });
  }

  // The end: what the clip is for.
  const endT = ease((t - (duration - END_CARD)) / 0.35);
  if (endT > 0) {
    ctx.globalAlpha = endT;
    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(0, 0, W, H);
    const bw = W - 120;
    roundRect(ctx, 60, H / 2 - 110, bw, 220, 40);
    ctx.fillStyle = holo(ctx, 60, 0, bw);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = f(800, 52);
    ctx.fillText(`Buy ${s.ticker} through`, W / 2, H / 2 - 32);
    ctx.fillText("this clip", W / 2, H / 2 + 32);
    ctx.fillStyle = "#fff";
    ctx.font = f(700, 34);
    ctx.fillText("popching.com", W / 2, H / 2 + 190);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** A quiet loop made on the spot, so there is nothing to license: a soft chord, a kick and a hat. */
function playMusic(ac: AudioContext, out: AudioNode, at: number, seconds: number) {
  const bus = ac.createGain();
  bus.gain.value = 0.16;
  bus.connect(out);
  const bpm = 96;
  const beat = 60 / bpm;
  const chords = [
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [55, 59, 62, 67],
    [52, 55, 59, 64],
  ];
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  for (let bar = 0; bar * 4 * beat < seconds; bar++) {
    const start = at + bar * 4 * beat;
    for (const note of chords[bar % chords.length]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "triangle";
      o.frequency.value = hz(note);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.07, start + 0.25);
      g.gain.linearRampToValueAtTime(0, start + 4 * beat);
      o.connect(g).connect(bus);
      o.start(start);
      o.stop(start + 4 * beat + 0.05);
    }
    for (let b = 0; b < 4; b++) {
      const when = start + b * beat;
      if (when > at + seconds) break;
      const k = ac.createOscillator();
      const kg = ac.createGain();
      k.frequency.setValueAtTime(120, when);
      k.frequency.exponentialRampToValueAtTime(40, when + 0.15);
      kg.gain.setValueAtTime(0.9, when);
      kg.gain.exponentialRampToValueAtTime(0.001, when + 0.2);
      k.connect(kg).connect(bus);
      k.start(when);
      k.stop(when + 0.22);
      const len = Math.floor(ac.sampleRate * 0.03);
      const noise = ac.createBuffer(1, len, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const h = ac.createBufferSource();
      const hg = ac.createGain();
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 7000;
      h.buffer = noise;
      hg.gain.value = 0.25;
      h.connect(hp).connect(hg).connect(bus);
      h.start(when + beat / 2);
    }
  }
}

/** The best format this browser can record: MP4 where it can, WebM otherwise. */
function pickFormat(): { mime: string; ext: "mp4" | "webm" } {
  const options: { mime: string; ext: "mp4" | "webm" }[] = [
    { mime: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  const found = options.find((o) => MediaRecorder.isTypeSupported(o.mime));
  if (!found) throw new Error("This browser cannot record video.");
  return found;
}

export function canRecord(): boolean {
  try {
    return typeof MediaRecorder !== "undefined" && !!document.createElement("canvas").captureStream && !!pickFormat();
  } catch {
    return false;
  }
}

/** How long a clip of this script will run, in seconds. */
export function clipLength(script: string, voice: AudioBuffer | null): number {
  const spoken = voice ? voice.duration : script.split(/\s+/).filter(Boolean).length * 0.42;
  return LEAD + spoken + 0.5 + END_CARD;
}

/**
 * Plays the scene on `canvas` and records it. Resolves with the finished
 * video file. `onProgress` gets 0 to 1 as it goes.
 */
export async function recordClip(
  canvas: HTMLCanvasElement,
  s: Scene,
  onProgress?: (done: number) => void,
  signal?: AbortSignal,
): Promise<File> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  canvas.width = W;
  canvas.height = H;

  const duration = clipLength(s.script, s.voice);
  const spoken = s.voice ? s.voice.duration : duration - LEAD - 0.5 - END_CARD;
  const words = timeWords(s.script, spoken);

  const ac = new AudioContext();
  // Browsers may start audio paused when it is not made right on a tap.
  await ac.resume().catch(() => {});
  if (ac.state !== "running") throw new Error("Audio would not start");
  const dest = ac.createMediaStreamDestination();
  const analyser = ac.createAnalyser();
  analyser.fftSize = 512;
  const levels = new Uint8Array(analyser.fftSize);
  const start = ac.currentTime + 0.15;

  if (s.voice) {
    const src = ac.createBufferSource();
    src.buffer = s.voice;
    const g = ac.createGain();
    g.gain.value = 1;
    src.connect(g);
    g.connect(dest);
    g.connect(analyser);
    src.start(start + LEAD);
  }
  if (s.music) playMusic(ac, dest, start, duration);

  const video = canvas.captureStream(FPS);
  const stream = new MediaStream([...video.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const { mime, ext } = pickFormat();
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));

  drawFrame(ctx, s, words, duration, 0, 0);
  rec.start(250);

  let smooth = 0;
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal?.aborted) return reject(new DOMException("Stopped", "AbortError"));
      const t = Math.max(0, ac.currentTime - start);
      let level = 0;
      if (s.voice) {
        analyser.getByteTimeDomainData(levels);
        let sum = 0;
        for (const v of levels) sum += ((v - 128) / 128) ** 2;
        // Eased a little, so a drawn mouth moves like talking rather than flickering.
        smooth = smooth * 0.35 + Math.min(1, Math.sqrt(sum / levels.length) * 5) * 0.65;
        level = smooth;
      }
      drawFrame(ctx, s, words, duration, t, level);
      onProgress?.(Math.min(1, t / duration));
      if (t >= duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).finally(() => {
    if (rec.state !== "inactive") rec.stop();
  });

  await stopped;
  video.getTracks().forEach((tr) => tr.stop());
  void ac.close();
  const blob = new Blob(parts, { type: mime.split(";")[0] });
  return new File([blob], `popching-ai-${s.ticker.toLowerCase()}.${ext}`, { type: blob.type });
}
