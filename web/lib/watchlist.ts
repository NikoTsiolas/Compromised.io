"use client";

// The reader's one watchlist: the companies and products they watch. The Feed's Watch button and
// Watching list (#16) and the lookup page's list (#12) all read and change this one list. Kept
// only in this browser: local storage when the browser allows it, otherwise memory for as long
// as the page is open, so a reload starts with none. It is never sent to our server, except as
// the body of a lookup the reader asks for. Every storage access is wrapped, so a browser that
// refuses storage (private mode, blocked site data) still gets a working list.
import { useSyncExternalStore } from "react";

export const WATCH_KEY = "compromised:watching:v1";

let memory: string[] = [];
let snapshot: string[] | null = null;
const listeners = new Set<() => void>();
const EMPTY: string[] = [];

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(WATCH_KEY);
    if (raw === null) return memory;
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? [...new Set(value.filter((v): v is string => typeof v === "string" && v.length > 0))]
      : [];
  } catch {
    return memory;
  }
}

function write(next: string[]) {
  memory = next;
  snapshot = next;
  try {
    window.localStorage.setItem(WATCH_KEY, JSON.stringify(next));
  } catch {
    // Storage refused: the list lives in memory until the page closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changing the list.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== WATCH_KEY) return;
    snapshot = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): string[] {
  if (snapshot === null) snapshot = read();
  return snapshot;
}

/** The watched companies, in the order they were added. Empty on the server and at hydration. */
export function useWatchlist(): string[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

/** Whether the browser keeps the list across reloads (false: storage refused, memory only). */
export function useWatchlistKept(): boolean {
  return useSyncExternalStore(subscribe, storageWorks, () => true);
}

let works: boolean | null = null;
function storageWorks(): boolean {
  if (works === null) {
    try {
      const probe = `${WATCH_KEY}:probe`;
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      works = true;
    } catch {
      works = false;
    }
  }
  return works;
}

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

/** Whether ``company`` is on the list, ignoring case ("windows" is "Windows"). */
export function isWatched(list: string[], company: string): boolean {
  return list.some((c) => same(c, company));
}

/** What a post is about, for the Watching filter: its organization and, for a product, the
 * vendor, so watching "Microsoft" also finds Windows posts, as the lookup does. */
export type WatchSubject = { organization: string | null | undefined; vendor?: string | null };

/** Whether ``subject`` concerns a company on the list (directly or through its vendor). */
export function watchesSubject(list: string[], subject: WatchSubject): boolean {
  return [subject.organization, subject.vendor].some((name) => name && isWatched(list, name));
}

export function watch(company: string) {
  const list = getSnapshot();
  if (!isWatched(list, company)) write([...list, company]);
}

export function unwatch(company: string) {
  write(getSnapshot().filter((c) => !same(c, company)));
}

export function toggleWatch(company: string) {
  if (isWatched(getSnapshot(), company)) unwatch(company);
  else watch(company);
}
