"use client";

import { useSyncExternalStore } from "react";
import { TRIAL, TRIAL_WALLET } from "./chain";
import { bandOf } from "./stocks";
import type { CallView, Feed } from "./types";

/**
 * Trial mode: everything a visitor does, kept in their own browser.
 *
 * They claim pretend dollars, buy and sell at the live prices and can post a
 * clip. None of it is sent anywhere. What they hold is in localStorage, a
 * clip's video is in IndexedDB, and only this browser ever sees either. The
 * rules are the ones the contract enforces: 1% of a buy through a clip goes
 * to its creator, a clip needs $10 of the stock behind it, and selling closes
 * it.
 */

/** What one claim gives. */
export const TRIAL_CLAIM = 100;
/** A visitor can claim again once they have less than this left. */
const CLAIM_UNDER = 50;
/** What a clip needs held behind it, in dollars. */
export const TRIAL_FLOOR_USD = 10;
/** The visitor's own clips are numbered from here, well clear of the example clips. */
const FIRST_CLIP = 1001;

export type TrialClip = {
  id: number;
  ticker: string;
  line: string;
  /** Unix seconds. */
  postedAt: number;
  /** Unix seconds when the visitor sold and the clip closed, or 0. */
  closedAt: number;
  /** Token price when posted and when sold. Missing on clips from before these were kept. */
  calledPrice?: number;
  closedPrice?: number;
};

export type Trial = {
  /** True once the first trial dollars have been claimed. */
  started: boolean;
  /** Trial dollars left to spend. */
  cash: number;
  /** Tokens held, by ticker. */
  tokens: Record<string, number>;
  clips: TrialClip[];
  /** The clips the visitor has bought through, so each counts them as a buyer. */
  boughtThrough: number[];
};

const EMPTY: Trial = { started: false, cash: 0, tokens: {}, clips: [], boughtThrough: [] };
const KEY = "popching.trial";

let state: Trial = EMPTY;
let loaded = false;
/** Dollars just claimed, until the line that says so has been shown. */
let notice = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function fromStorage(): Trial {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Trial> | null;
    if (!saved || typeof saved.cash !== "number" || !Number.isFinite(saved.cash)) return EMPTY;
    return {
      started: !!saved.started,
      cash: Math.max(0, saved.cash),
      tokens: Object.fromEntries(
        Object.entries(saved.tokens ?? {}).filter(([, n]) => typeof n === "number" && Number.isFinite(n) && n > 0),
      ),
      clips: (saved.clips ?? []).filter((c) => c && typeof c.id === "number" && typeof c.ticker === "string"),
      boughtThrough: (saved.boughtThrough ?? []).filter((id) => typeof id === "number"),
    };
  } catch {
    return EMPTY;
  }
}

/** The trial as it stands. Read from the browser the first time it is asked for. */
export function getTrial(): Trial {
  if (TRIAL && !loaded && typeof window !== "undefined") {
    loaded = true;
    state = fromStorage();
    void loadVideos();
    // Another tab of the app changing the trial changes it here too.
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      state = fromStorage();
      void loadVideos();
      emit();
    });
  }
  return state;
}

function save(next: Trial) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {} // a browser that will not store it still runs the trial until the page is closed
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useTrial(): Trial {
  return useSyncExternalStore(subscribe, getTrial, () => EMPTY);
}

/** Dollars just claimed, for the line that says so. 0 when there is nothing to say. */
export function useTrialNotice(): number {
  return useSyncExternalStore(
    subscribe,
    () => notice,
    () => 0,
  );
}

export function clearTrialNotice() {
  if (!notice) return;
  notice = 0;
  emit();
}

export const canClaim = (trial: Trial) => !trial.started || trial.cash < CLAIM_UNDER;

/** The trial's faucet. Returns the dollars added, or 0 if there is plenty left. */
export function claimTrial(): number {
  const trial = getTrial();
  if (!canClaim(trial)) return 0;
  notice = TRIAL_CLAIM;
  save({ ...trial, started: true, cash: trial.cash + TRIAL_CLAIM });
  return TRIAL_CLAIM;
}

const isOwn = (callId: number | undefined) => !!callId && callId >= FIRST_CLIP;

/**
 * Buys `usd` of a stock at `price` a token. Through a clip, 1% goes to its
 * creator, as the contract has it. Through the visitor's own clip that 1%
 * would only come back to them, so none is taken.
 */
export function trialBuy(args: { ticker: string; price: number; usd: number; callId?: number }) {
  const trial = getTrial();
  const fee = args.callId && !isOwn(args.callId) ? args.usd * 0.01 : 0;
  const tokens = (args.usd - fee) / args.price;
  save({
    ...trial,
    cash: trial.cash - args.usd,
    tokens: { ...trial.tokens, [args.ticker]: (trial.tokens[args.ticker] ?? 0) + tokens },
    boughtThrough:
      args.callId && !isOwn(args.callId) && !trial.boughtThrough.includes(args.callId)
        ? [...trial.boughtThrough, args.callId]
        : trial.boughtThrough,
  });
  return { tokens, fee };
}

/** Sells all of a stock at `price` a token, which closes the visitor's clip for it. Returns the dollars. */
export function trialSell(args: { ticker: string; price: number }): number {
  const trial = getTrial();
  const { [args.ticker]: held = 0, ...rest } = trial.tokens;
  const got = held * args.price;
  const now = Math.floor(Date.now() / 1000);
  save({
    ...trial,
    cash: trial.cash + got,
    tokens: rest,
    clips: trial.clips.map((c) =>
      c.ticker === args.ticker && !c.closedAt ? { ...c, closedAt: now, closedPrice: args.price } : c,
    ),
  });
  return got;
}

/** Adds the visitor's clip to their own feed. Returns its number. */
export async function trialPost(args: { ticker: string; line: string; file: Blob; price: number }): Promise<number> {
  const id = FIRST_CLIP + getTrial().clips.length;
  videos.set(id, URL.createObjectURL(args.file));
  // Without IndexedDB the video lasts until the page is closed, and the clip is words only after that.
  await store("readwrite", (s) => s.put(args.file, id)).catch(() => {});
  const trial = getTrial();
  save({
    ...trial,
    clips: [...trial.clips, {
        id,
        ticker: args.ticker,
        line: args.line,
        postedAt: Math.floor(Date.now() / 1000),
        closedAt: 0,
        calledPrice: args.price,
      },],
  });
  return id;
}

/** Forgets the whole trial: dollars, holdings and clips. */
export function resetTrial() {
  for (const url of videos.values()) URL.revokeObjectURL(url);
  videos.clear();
  void store("readwrite", (s) => s.clear()).catch(() => {});
  notice = 0;
  state = EMPTY;
  try {
    localStorage.removeItem(KEY);
  } catch {}
  emit();
}

// The clips' videos. IndexedDB keeps the files; each is given an address the
// page can play it from, which lasts until the page is closed.

const videos = new Map<number, string>();

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open("popching-trial", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("videos");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction("videos", mode);
      const request = run(tx.objectStore("videos"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

async function loadVideos() {
  const missing = state.clips.filter((c) => !videos.has(c.id));
  if (missing.length === 0) return;
  for (const clip of missing) {
    const file = await store<Blob | undefined>("readonly", (s) => s.get(clip.id)).catch(() => undefined);
    if (file instanceof Blob && !videos.has(clip.id)) videos.set(clip.id, URL.createObjectURL(file));
  }
  // A new object, so every screen showing the trial draws again with the videos in.
  state = { ...state };
  emit();
}

/**
 * The feed as the visitor sees it in trial mode: the clips everyone gets,
 * with their own in front. A clip of theirs carries the same proof as one on
 * chain would: when it was posted, what they hold, and whether they sold.
 */
export function withTrial(feed: Feed, trial: Trial): Feed {
  if (trial.clips.length === 0 && trial.boughtThrough.length === 0) return feed;
  const prices = new Map(feed.stocks.map((s) => [s.ticker, s.price]));
  const mine = trial.clips
    .filter((clip) => prices.has(clip.ticker))
    .map(
      (clip): CallView => ({
        id: clip.id,
        creator: TRIAL_WALLET,
        ticker: clip.ticker,
        postedAt: clip.postedAt,
        closedAt: clip.closedAt,
        video: videos.get(clip.id) ?? null,
        line: clip.line,
        buyers: 0,
        creatorBuyers: 0,
        calledPrice: clip.calledPrice ?? null,
        closedPrice: clip.closedPrice ?? null,
        open: !clip.closedAt,
        band: bandOf((trial.tokens[clip.ticker] ?? 0) * prices.get(clip.ticker)!),
      }),
    );
  // A clip the visitor bought through counts them among its buyers, as a buy on chain would.
  const bought = new Set(trial.boughtThrough);
  const extra = new Map<string, number>();
  for (const c of feed.calls) if (bought.has(c.id)) extra.set(c.creator, (extra.get(c.creator) ?? 0) + 1);
  const theirs = feed.calls.map((c) =>
    extra.has(c.creator)
      ? { ...c, buyers: c.buyers + (bought.has(c.id) ? 1 : 0), creatorBuyers: c.creatorBuyers + extra.get(c.creator)! }
      : c,
  );
  return { ...feed, calls: [...mine.reverse(), ...theirs] };
}
