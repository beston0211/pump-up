import { Hono } from "hono";
import type { AppEnv } from "../env";

interface EntryInput {
  id: string;
  title: string;
  category?: string;
  amount?: number | null;
  note?: string;
  created_at: string;
}

export const entries = new Hono<AppEnv>();

/** Latest synced entries. */
entries.get("/", async (c) => {
  const limit = Math.min(200, Math.max(1, Number(c.req.query("limit")) || 50));
  const { results } = await c.env.DB.prepare(
    "SELECT id, title, category, amount, note, created_at, synced_at FROM entries ORDER BY created_at DESC LIMIT ?",
  )
    .bind(limit)
    .all();
  return c.json({ entries: results });
});

/**
 * Sync a batch of entries from a device. Body: { entries: EntryInput[] }
 * Idempotent: ids are generated on the device and duplicates are ignored,
 * so the client can safely retry after a flaky connection.
 */
entries.post("/", async (c) => {
  const body = await c.req.json<{ entries?: EntryInput[] }>();
  const list = Array.isArray(body.entries) ? body.entries.slice(0, 500) : [];
  const valid = list.filter((e) => typeof e?.id === "string" && e.id && typeof e.title === "string" && e.title.trim());
  if (valid.length === 0) return c.json({ synced: [] });

  const stmt = c.env.DB.prepare(
    "INSERT OR IGNORE INTO entries (id, title, category, amount, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  await c.env.DB.batch(
    valid.map((e) =>
      stmt.bind(
        e.id.slice(0, 64),
        e.title.trim().slice(0, 200),
        (e.category || "general").toString().trim().slice(0, 50) || "general",
        typeof e.amount === "number" && Number.isFinite(e.amount) ? e.amount : null,
        e.note ? String(e.note).slice(0, 2000) : null,
        e.created_at || new Date().toISOString(),
      ),
    ),
  );
  return c.json({ synced: valid.map((e) => e.id) });
});
