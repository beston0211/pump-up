import { Hono } from "hono";
import type { AppEnv } from "../env";
import { isDatasetTable, q, toColumnNames, toIdentifier } from "../sql";

// D1 allows at most 100 bound parameters per statement.
const MAX_PARAMS = 100;
const MAX_ROWS_PER_REQUEST = 1000;

export interface DatasetMeta {
  name: string;
  label: string;
  columns: string[];
  row_count: number;
  created_at: string;
}

export async function getDataset(db: D1Database, name: string): Promise<DatasetMeta | null> {
  if (!isDatasetTable(name)) return null;
  const row = await db
    .prepare("SELECT name, label, columns, row_count, created_at FROM datasets WHERE name = ?")
    .bind(name)
    .first<Omit<DatasetMeta, "columns"> & { columns: string }>();
  return row ? { ...row, columns: JSON.parse(row.columns) } : null;
}

export const datasets = new Hono<AppEnv>();

/** List all uploaded tables. */
datasets.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT name, label, columns, row_count, created_at FROM datasets ORDER BY created_at DESC",
  ).all<Omit<DatasetMeta, "columns"> & { columns: string }>();
  return c.json({ datasets: results.map((r) => ({ ...r, columns: JSON.parse(r.columns) })) });
});

/** Create a table from a CSV header. Body: { name: string, headers: string[] } */
datasets.post("/", async (c) => {
  const body = await c.req.json<{ name?: string; headers?: string[] }>();
  const headers = Array.isArray(body.headers) ? body.headers.map(String) : [];
  if (headers.length === 0) return c.json({ error: "headers are required" }, 400);
  if (headers.length > MAX_PARAMS) return c.json({ error: `At most ${MAX_PARAMS} columns are supported` }, 400);

  const label = (body.name || "dataset").toString().slice(0, 100);
  const base = `csv_${toIdentifier(label.replace(/\.csv$/i, ""), "dataset")}`.slice(0, 56);
  const columns = toColumnNames(headers);

  // Pick a free table name: csv_sales, csv_sales_2, ...
  let name = base;
  for (let n = 2; await getDataset(c.env.DB, name); n++) name = `${base}_${n}`;

  const ddl = `CREATE TABLE ${q(name)} (_id INTEGER PRIMARY KEY AUTOINCREMENT, ${columns
    .map((col) => `${q(col)} TEXT`)
    .join(", ")})`;

  await c.env.DB.batch([
    c.env.DB.prepare(ddl),
    c.env.DB.prepare("INSERT INTO datasets (name, label, columns) VALUES (?, ?, ?)").bind(
      name,
      label,
      JSON.stringify(columns),
    ),
  ]);

  return c.json({ name, label, columns }, 201);
});

/** Append rows. Body: { rows: string[][] } in the same column order as the header. */
datasets.post("/:name/rows", async (c) => {
  const meta = await getDataset(c.env.DB, c.req.param("name"));
  if (!meta) return c.json({ error: "Unknown table" }, 404);

  const { rows } = await c.req.json<{ rows?: unknown[][] }>();
  if (!Array.isArray(rows)) return c.json({ error: "rows must be an array" }, 400);
  if (rows.length > MAX_ROWS_PER_REQUEST) {
    return c.json({ error: `Send at most ${MAX_ROWS_PER_REQUEST} rows per request` }, 400);
  }
  if (rows.length === 0) return c.json({ inserted: 0 });

  const cols = meta.columns;
  const rowsPerStmt = Math.max(1, Math.floor(MAX_PARAMS / cols.length));
  const placeholders = `(${cols.map(() => "?").join(", ")})`;
  const statements: D1PreparedStatement[] = [];

  for (let i = 0; i < rows.length; i += rowsPerStmt) {
    const chunk = rows.slice(i, i + rowsPerStmt);
    const values: (string | null)[] = [];
    for (const row of chunk) {
      for (let j = 0; j < cols.length; j++) {
        const v = Array.isArray(row) ? row[j] : undefined;
        values.push(v === undefined || v === null || v === "" ? null : String(v));
      }
    }
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO ${q(meta.name)} (${cols.map(q).join(", ")}) VALUES ${chunk.map(() => placeholders).join(", ")}`,
      ).bind(...values),
    );
  }
  statements.push(
    c.env.DB.prepare("UPDATE datasets SET row_count = row_count + ? WHERE name = ?").bind(rows.length, meta.name),
  );

  await c.env.DB.batch(statements); // runs as one transaction
  return c.json({ inserted: rows.length });
});

/** Read rows with optional search and pagination: ?q=&page=1&pageSize=25 */
datasets.get("/:name/rows", async (c) => {
  const meta = await getDataset(c.env.DB, c.req.param("name"));
  if (!meta) return c.json({ error: "Unknown table" }, 404);

  const page = Math.max(1, Number(c.req.query("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize")) || 25));
  const search = (c.req.query("q") || "").trim();

  // ?1 is reused for every column, so this works for any column count.
  const where = search ? `WHERE ${meta.columns.map((col) => `${q(col)} LIKE ?1`).join(" OR ")}` : "";
  const params = search ? [`%${search}%`] : [];
  const table = q(meta.name);

  const [count, rows] = await c.env.DB.batch<Record<string, unknown>>([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table} ${where}`).bind(...params),
    c.env.DB.prepare(`SELECT * FROM ${table} ${where} ORDER BY _id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`).bind(
      ...params,
    ),
  ]);

  return c.json({
    table: meta.name,
    label: meta.label,
    columns: meta.columns,
    rows: rows.results,
    total: Number(count.results[0]?.total ?? 0),
    page,
    pageSize,
  });
});

/** Drop a table. */
datasets.delete("/:name", async (c) => {
  const meta = await getDataset(c.env.DB, c.req.param("name"));
  if (!meta) return c.json({ error: "Unknown table" }, 404);
  await c.env.DB.batch([
    c.env.DB.prepare(`DROP TABLE IF EXISTS ${q(meta.name)}`),
    c.env.DB.prepare("DELETE FROM datasets WHERE name = ?").bind(meta.name),
  ]);
  return c.json({ deleted: meta.name });
});
