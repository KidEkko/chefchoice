"use client";

import { useSyncExternalStore } from "react";

// A small wrapper around localStorage that React components can subscribe to. Written for guest
// favorites, and meant to be reused for a guest pantry later.
//
// useSyncExternalStore (rather than useState + useEffect) is React's tool for reading outside state:
// every component sees the same value, writes in one tab show up in other tabs (the "storage" event),
// and the server render uses getServerSnapshot, so hydration doesn't mismatch.

const CHANGE_EVENT = "chefchoice:local-store";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange); // other tabs
  window.addEventListener(CHANGE_EVENT, onChange); // this tab
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** The raw stored text, or null. Reading can throw when storage is blocked (some private modes). */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Stores text under key (null removes it) and tells subscribed components in this tab. */
export function writeStored(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage full or blocked: the change just isn't saved
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * The text stored under key, kept up to date. null on the server and during hydration, so the first
 * client render matches the HTML; the stored value follows right after.
 */
export function useStoredString(key: string): string | null {
  return useSyncExternalStore(subscribe, () => readStored(key), () => null);
}

const noSubscribe = () => () => {};

/** False on the server and during hydration, true after. Tells "nothing stored" apart from "not read yet". */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}
