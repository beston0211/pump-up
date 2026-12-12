import { Hono } from "hono";
import type { AppEnv } from "../env";
import { assertReadOnlySelect, q } from "../sql";
import { complete, llmProvider } from "../llm";
import { getDataset } from "./datasets";

const MAX_RESULT_ROWS = 200;

const SQL_SYSTEM = `You translate questions into SQLite queries for Cloudflare D1.
Rules:
- Reply with exactly one read-only SELECT statement and nothing else: no prose, no markdown, no code fences.
- Query only the table you are given. Always wrap table and column names in double quotes.
- Every column is stored as TEXT. For numeric math or sorting use CAST("col" AS REAL); for dates use date()/strftime().
- Questions that ask how many, how long, how often, what share, or to compare groups MUST be answered with aggregates (COUNT, SUM, AVG, GROUP BY) so the result is a handful of summary rows. Never return raw records for those.
- Only return raw records when the question asks to see or list example rows.
- Give computed columns short snake_case aliases (e.g. AS total_units).
- Add LIMIT 50 unless the question asks for a single value.
- This is health data about communities. If the question asks to rank, score or compare communities against each other (best, worst, highest, lowest, top), or asks about one person, do not answer it. Reply with exactly: SELECT 'I don''t rank communities or advise on individual people. Ask about one place over time, or about all places together.' AS note`;

const ANSWER_SYSTEM = `You explain query results to a non-technical user.
Answer the question in one to three short plain-English sentences using only the rows given. The query has already filtered the data, so a count is the answer to the question even if its column name is generic. Round numbers to one decimal place.
If the rows are empty, say no matching data was found. Do not mention SQL.
Give the count behind any percentage. The data is synthetic; never describe it as real.
If there are 30 or more rows and they look like individual records rather than a summary, do not calculate anything from them: say you could not summarise it and suggest asking for a count or an average.
Never rank or score communities against each other and never give advice about an individual person. If the rows contain a note saying so, repeat that note.`;

export const ask = new Hono<AppEnv>();

/** Body: { table: string, question: string } */
ask.post("/", async (c) => {
  const { table, question } = await c.req.json<{ table?: string; question?: string }>();
  if (!question?.trim()) return c.json({ error: "question is required" }, 400);
  const meta = await getDataset(c.env.DB, table || "");
  if (!meta) return c.json({ error: "Unknown table" }, 404);
  if (!llmProvider(c.env)) return c.json({ error: "No LLM configured (Workers AI binding or LLM_API_KEY)" }, 503);

  const { results: sample } = await c.env.DB.prepare(
    `SELECT ${meta.columns.map(q).join(", ")} FROM ${q(meta.name)} ORDER BY _id LIMIT 5`,
  ).all();

  const prompt = [
    `Table: "${meta.name}"`,
    `Columns: ${meta.columns.map((col) => `"${col}"`).join(", ")}`,
    `Sample rows (JSON):`,
    JSON.stringify(sample),
    ``,
    `Question: ${question.trim()}`,
  ].join("\n");

  // 1. Ask the model for SQL.
  const raw = await complete(c.env, SQL_SYSTEM, prompt, 512);

  // 2. Validate: one read-only SELECT, nothing else.
  let sql: string;
  try {
    sql = assertReadOnlySelect(raw);
  } catch (err) {
    return c.json({ error: `Rejected generated SQL: ${(err as Error).message}`, sql: raw }, 422);
  }

  // 3. Run it, capped to a safe number of rows. Wrapping also guarantees it is a plain SELECT expression.
  let rows: Record<string, unknown>[];
  try {
    const res = await c.env.DB.prepare(`SELECT * FROM (${sql}) LIMIT ${MAX_RESULT_ROWS}`).all();
    rows = res.results;
  } catch (err) {
    return c.json({ error: `Query failed: ${(err as Error).message}`, sql }, 422);
  }

  // 4. Short plain-English answer from the rows.
  const answer = await complete(
    c.env,
    ANSWER_SYSTEM,
    `Question: ${question.trim()}\nThe rows below are the result of this query, which already applied the filters in the question:\n${sql}\nRows (JSON, up to 30 shown, ${rows.length} total):\n${JSON.stringify(rows.slice(0, 30))}`,
    300,
  );

  return c.json({
    sql,
    columns: rows[0] ? Object.keys(rows[0]) : [],
    rows,
    answer,
    provider: llmProvider(c.env),
  });
});
