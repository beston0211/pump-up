// Offline-first storage for the form: entries are saved to IndexedDB first,
// then pushed to the server whenever we're online. Pending = saved locally, not yet synced.
import { openDB, type IDBPDatabase } from "idb";
import { useEffect, useState, useSyncExternalStore } from "react";

export interface Entry {
  id: string;
  title: string;
  category: string;
  amount: number | null;
  note: string;
  created_at: string;
}

const DB_NAME = "hackathon-starter";
const STORE = "outbox";

let dbPromise: Promise<IDBPDatabase> | null = null;
const db = () =>
  (dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore(STORE, { keyPath: "id" });
    },
  }));

// --- change notifications so every component sees the same pending count ---
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export async function listPending(): Promise<Entry[]> {
  const all = (await (await db()).getAll(STORE)) as Entry[];
  return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function saveEntry(input: Omit<Entry, "id" | "created_at">): Promise<Entry> {
  const entry: Entry = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() };
  await (await db()).put(STORE, entry);
  notify();
  void sync();
  return entry;
}

let syncing: Promise<number> | null = null;

/** Push pending entries to the server. Returns how many were synced. Safe to call any time. */
export function sync(): Promise<number> {
  if (syncing) return syncing;
  syncing = (async () => {
    if (!navigator.onLine) return 0;
    const pending = await listPending();
    if (pending.length === 0) return 0;
    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entries: pending }),
      });
      if (!res.ok) return 0;
      const { synced } = (await res.json()) as { synced: string[] };
      const tx = (await db()).transaction(STORE, "readwrite");
      await Promise.all([...synced.map((id) => tx.store.delete(id)), tx.done]);
      notify();
      window.dispatchEvent(new CustomEvent("entries-synced"));
      return synced.length;
    } catch {
      return 0; // network failed: keep everything pending and retry later
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/** Start background syncing: on load, when the browser comes back online, and every 30s. */
export function startAutoSync() {
  window.addEventListener("online", () => void sync());
  setInterval(() => void sync(), 30_000);
  void sync();
}

/** Live list of pending entries. */
export function usePending(): Entry[] {
  const [items, setItems] = useState<Entry[]>([]);
  useEffect(() => {
    const load = () => void listPending().then(setItems);
    load();
    return subscribe(load);
  }, []);
  return items;
}

/** Live online/offline flag. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
  );
}
