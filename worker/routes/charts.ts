import { Hono } from "hono";
import type { AppEnv } from "../env";
import { q } from "../sql";
import { getDataset } from "./datasets";

// Every chart route returns the same shape, so one <Chart url=...> component can render any of them:
//   { data: [{ label: string, value: number }] }
export interface ChartPoint {
  label: string;
  value: number;
}

export const charts = new Hono<AppEnv>();

/**
 * Entries grouped by category or by day.
 * ?groupBy=category|day  &metric=count|sum (sum adds up `amount`)
 */
charts.get("/entries", async (c) => {
  const groupBy = c.req.query("groupBy") === "day" ? "day" : "category";
  const metric = c.req.query("metric") === "sum" ? "sum" : "count";
  const labelExpr = groupBy === "day" ? "substr(created_at, 1, 10)" : "category";
  const valueExpr = metric === "sum" ? "COALESCE(SUM(amount), 0)" : "COUNT(*)";
  const order = groupBy === "day" ? "label ASC" : "value DESC";

  const { results } = await c.env.DB.prepare(
    `SELECT ${labelExpr} AS label, ${valueExpr} AS value FROM entries GROUP BY label ORDER BY ${order} LIMIT 60`,
  ).all<ChartPoint>();
  return c.json({ data: results });
});

/** Row count per distinct value of one column of an uploaded table: ?groupBy=<column>&limit=12 */
charts.get("/datasets/:name", async (c) => {
  const meta = await getDataset(c.env.DB, c.req.param("name"));
  if (!meta) return c.json({ error: "Unknown table" }, 404);
  const column = c.req.query("groupBy") || meta.columns[0];
  if (!meta.columns.includes(column)) return c.json({ error: "Unknown column" }, 400);
  const limit = Math.min(50, Math.max(1, Number(c.req.query("limit")) || 12));

  const { results } = await c.env.DB.prepare(
    `SELECT COALESCE(${q(column)}, '(empty)') AS label, COUNT(*) AS value
       FROM ${q(meta.name)} GROUP BY label ORDER BY value DESC LIMIT ?`,
  )
    .bind(limit)
    .all<ChartPoint>();
  return c.json({ data: results });
});
