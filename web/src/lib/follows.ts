"use client";

import { useSyncExternalStore } from "react";

/**
 * The creators a visitor follows, kept in their own browser. There are no
 * accounts, so a follow is this browser's alone: it shapes the visitor's
 * Following tab and nothing anyone else sees.
 */
const KEY = "popching.follows";
const NONE: string[] = [];

let state: string[] = NONE;
let loaded = false;
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((a) => typeof a === "string").map((a) => a.toLowerCase()) : NONE;
  } catch {
    return NONE;
  }
}

function get(): string[] {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    state = read();
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      state = read();
      listeners.forEach((l) => l());
    });
  }
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Everyone this browser follows, lower-cased, read once. */
export const followsNow = get;

/** Everyone this browser follows, lower-cased. */
export function useFollows(): string[] {
  return useSyncExternalStore(subscribe, get, () => NONE);
}

export function toggleFollow(address: string) {
  const a = address.toLowerCase();
  const now = get();
  state = now.includes(a) ? now.filter((x) => x !== a) : [...now, a];
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {} // a browser that will not store it keeps the follow until the page is closed
  listeners.forEach((l) => l());
}
