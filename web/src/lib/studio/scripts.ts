/**
 * Script ideas for a clip, written from the stock's live numbers in the
 * presenter's own way of talking. No model is asked: the lines are filled in
 * here, so suggesting costs nothing and says nothing the numbers do not.
 *
 * Every line stays on the right side of a few rules: no promised returns, no
 * "can't lose", and the clip says the creator holds the stock and that the
 * link closes if they sell, which is how PopChing works.
 */

import type { Candle } from "@/lib/types";
import type { Style } from "./presenters";

export type Numbers = {
  ticker: string;
  name: string;
  /** Price of one share. */
  price: number;
  /** 24-hour change, in percent. */
  change: number;
  candles: Candle[];
};

/** Change over the last five days, in percent, or null if the chart does not reach. */
export function fiveDayMove(candles: Candle[]): number | null {
  if (candles.length < 2) return null;
  const last = candles[candles.length - 1];
  const from = candles.find((c) => c[0] >= last[0] - 5 * 86400) ?? candles[0];
  if (!from[4]) return null;
  return ((last[4] - from[4]) / from[4]) * 100;
}

const pct = (n: number) => `${Math.abs(n) < 10 ? Math.abs(n).toFixed(1) : Math.round(Math.abs(n))} percent`;
const dollars = (n: number) => {
  const whole = Math.floor(n);
  const cents = Math.round((n - whole) * 100);
  return cents ? `${whole} dollars ${cents}` : `${whole} dollars`;
};

/** Short company name for speech: "NVIDIA Corporation" says "NVIDIA". */
const said = (name: string) =>
  name.replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Holdings|Platforms|Ltd\.?|plc|Co\.?|Company|Group)\b.*$/i, "").trim() || name;

/** Three scripts, each about 12 to 18 seconds when spoken. */
export function suggestScripts(style: Style, n: Numbers): string[] {
  const co = said(n.name);
  const day = n.change;
  const week = fiveDayMove(n.candles);
  const dayWord = day >= 0 ? "up" : "down";
  const weekLine =
    week === null ? "" : week >= 0 ? `It's up ${pct(week)} over five days.` : `It's down ${pct(week)} over five days.`;
  const close = "If I sell, this link stops working.";

  switch (style) {
    case "hype":
      return [
        `${co}! ${dayWord === "up" ? "Up" : "Down"} ${pct(day)} today and I'm still holding. ${weekLine} You can buy it right here through my clip. ${close} Not financial advice.`,
        `Everyone's talking about ${co}. I didn't just talk. I bought it, and I'm holding it right now. Tap buy and you get the same stock I hold. ${close}`,
        `${n.ticker} at ${dollars(n.price)} a share. I'm in. My link only works while I hold it, so you'll know the second I'm out. Not advice, just my bag.`,
      ];
    case "calm":
      return [
        `${co} trades at ${dollars(n.price)} a share, ${dayWord} ${pct(day)} today. ${weekLine} I hold it for the long run. ${close}`,
        `Here is why I hold ${co}. I like the business and I'm not in a hurry. The chart is below. ${close} Not financial advice.`,
        `One number for you: ${dollars(n.price)} a share for ${co}. I bought some and I'm keeping it. You can buy the same through this clip. ${close}`,
      ];
    case "warm":
      return [
        `Hi! Quick one on ${co}. It's ${dayWord} ${pct(day)} today. ${weekLine} I hold it, and if you want some too, the buy button is right here. ${close}`,
        `So I finally bought ${co}. Not much, but it's mine. If you buy through my clip, I get a tiny fee, and my link closes if I ever sell. Not advice!`,
        `${co} in one sentence: I use it, I like it, I hold it. That's my whole reason. ${close}`,
      ];
    case "deadpan":
      return [
        `${co}. ${dayWord === "up" ? "Up" : "Down"} ${pct(day)} today. I'm told this is exciting. I hold it anyway. ${close} Which would be awkward.`,
        `This is my serious face. I own ${co}. That's the clip. ${close} Not advice. Barely a clip.`,
        `${n.ticker}, ${dollars(n.price)} a share. ${weekLine} I have no further comments. Except I hold it. ${close}`,
      ];
    case "sharp":
      return [
        `${n.ticker}. ${dollars(n.price)} a share. ${dayWord === "up" ? "Up" : "Down"} ${pct(day)} today. ${weekLine} I hold it. ${close}`,
        `I don't post stocks I don't own. I own ${co}. Buy it through this clip if you want it. ${close}`,
        `${co}: I bought it, I'm holding it, and the link proves it. The second I sell, it closes. Not financial advice.`,
      ];
    case "dry":
    default:
      return [
        `${co} is ${dayWord} ${pct(day)} today. ${weekLine} Yes, I hold it. No, I'm not selling. ${close}`,
        `Everyone has a ${co} take. Mine is simple. I bought it. You can too, right here. ${close} Not advice, obviously.`,
        `${n.ticker} at ${dollars(n.price)}. I hold it, which is more than most people posting about it can say. ${close}`,
      ];
  }
}

/** True if the script says the link closes when the creator sells. */
export const saysLinkCloses = (script: string) =>
  /\b(link|clip)\b[^.!?]*\b(stop|stops|close|closes|closed|shut|shuts|dies|ends|off)\b/i.test(script) ||
  /\b(stop|stops|close|closes|shut|shuts)\b[^.!?]*\b(link|clip)\b/i.test(script);

/** A script that does not say the link closes on a sale, with that said at the end. */
export function withLinkRule(script: string): string {
  const text = script.trim();
  return saysLinkCloses(text) ? text : `${text}${/[.!?]$/.test(text) ? "" : "."} If I sell, this link stops working.`;
}

/** Phrases a script may not use, whoever wrote it. */
const BANNED = [
  /guarantee/i,
  /can'?t lose/i,
  /risk[- ]?free/i,
  /100\s*(%|percent)\s*(sure|safe|gain|return)/i,
  /\b(to the moon|10x|100x)\b/i,
  /\bsure thing\b/i,
  /\bfree money\b/i,
  /\bget rich\b/i,
];

/** Null if the script is fine, or why it is not. */
export function checkScript(script: string): string | null {
  const text = script.trim();
  if (text.length < 10) return "Write a little more.";
  if (text.length > 400) return "Keep it under 400 characters, about 20 seconds.";
  if (BANNED.some((b) => b.test(text))) return "Leave out promises of returns, like guaranteed or can't lose.";
  if (/https?:\/\/|www\./i.test(text)) return "Leave links out. The clip carries its own.";
  return null;
}
