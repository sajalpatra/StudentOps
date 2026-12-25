// Tells open screens that something was saved. The message carries no data:
// each screen then asks its own API again, which checks what it may see.
//
// The list of listeners lives in this server's memory, so it works with one
// server. Several servers would need a shared channel, e.g. Postgres NOTIFY.

type Listener = () => void;

// On globalThis, so every route shares one list even if modules are loaded twice.
const store = globalThis as unknown as { liveListeners?: Set<Listener> };
const listeners = (store.liveListeners ??= new Set<Listener>());

export function onChange(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function announceChange() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A closed connection must never fail the save that is being announced.
      listeners.delete(listener);
    }
  }
}
