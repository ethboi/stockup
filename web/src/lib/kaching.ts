"use client";

import { useSyncExternalStore } from "react";

/**
 * The sound of a buy landing: the thunk of a till drawer, then a bell struck
 * twice. It is made in the browser, so there is no file to load.
 *
 * A browser only lets a page make sound from a press, and a buy finishes a
 * moment after one. So the press wakes the sound up (`primeKaChing`) and the
 * receipt plays it (`playKaChing`).
 */

const KEY = "popching.kaching";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function isOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Whether a buy makes its sound. On until the visitor turns it off. */
export function useKaChing(): boolean {
  return useSyncExternalStore(subscribe, isOn, () => true);
}

export function setKaChing(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((listener) => listener());
}

let ctx: AudioContext | null = null;

/** Wake the sound up. Call it from the press that starts a buy. */
export function primeKaChing() {
  if (!isOn()) return;
  try {
    const Make = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new Make();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {}
}

/** One strike of the bell: a tone and three fainter ones above it, each dying away faster. */
function bell(audio: AudioContext, out: AudioNode, at: number, pitch: number) {
  const partials: [number, number, number][] = [
    [1, 0.5, 0.9],
    [2.01, 0.22, 0.6],
    [3.02, 0.12, 0.35],
    [4.2, 0.06, 0.2],
  ];
  for (const [times, level, lasts] of partials) {
    const tone = audio.createOscillator();
    tone.type = "sine";
    tone.frequency.value = pitch * times;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    tone.connect(gain).connect(out);
    tone.start(at);
    tone.stop(at + lasts + 0.05);
  }
}

/** Ka-ching. Silent if the sound is off, or was never woken by a press. */
export function playKaChing() {
  if (!ctx || !isOn()) return;
  try {
    const start = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = 0.42;
    out.connect(ctx.destination);

    // "Ka": a short burst of noise, like a drawer hitting its stop.
    const length = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1800;
    band.Q.value = 0.8;
    const thunk = ctx.createGain();
    thunk.gain.setValueAtTime(0.9, start);
    thunk.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
    noise.connect(band).connect(thunk).connect(out);
    noise.start(start);
    noise.stop(start + 0.09);

    // "Ching": the bell, twice, the second a little higher.
    bell(ctx, out, start + 0.09, 2093);
    bell(ctx, out, start + 0.21, 2637);
  } catch {}
}
