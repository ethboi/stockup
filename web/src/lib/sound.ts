"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether clips play with sound. A browser will only start a video by itself
 * if it is silent, so the feed opens muted. Once a visitor turns sound on it
 * stays on for every clip after.
 */
let muted = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setMuted(next: boolean) {
  muted = next;
  listeners.forEach((listener) => listener());
}

export function useMuted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => muted,
    () => true,
  );
}
