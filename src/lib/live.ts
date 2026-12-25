// Tells open screens that something was saved. The message only names what kind
// of thing changed: a screen that shows it asks its own API again, which checks
// what it may see.
//
// The list of listeners lives in this server's memory, so it works with one
// server. Several servers would need a shared channel, e.g. Postgres NOTIFY.

import { savedTopics, type Topics } from "@/lib/live-topics";

export type Change = {
  topics: Topics;
  /** If set, only these students are told. Staff always are. */
  studentIds?: string[];
};

type Listener = (change: Change) => void;

// On globalThis, so every route shares one list even if modules are loaded twice.
const store = globalThis as unknown as { liveListeners?: Set<Listener> };
const listeners = (store.liveListeners ??= new Set<Listener>());

export function onChange(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

const audiences = new WeakMap<Request, string[]>();

/**
 * Call in a handler whose save matters to some students only, so the others do
 * not all load their screens again.
 */
export function onlyStudents(request: Request, studentIds: string[]) {
  audiences.set(request, studentIds);
}

/** Called by route() after every successful save. */
export function announceSave(request: Request) {
  const topics = savedTopics(new URL(request.url).pathname);
  if (topics?.length === 0) return;

  const change = { topics, studentIds: audiences.get(request) };

  for (const listener of listeners) {
    try {
      listener(change);
    } catch {
      // A closed connection must never fail the save that is being announced.
      listeners.delete(listener);
    }
  }
}
