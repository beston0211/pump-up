// Helpers for building and checking SQL safely.

/** Quote an identifier for SQLite. Only ever used on names we generated/validated. */
export const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

/** Turn arbitrary text (a CSV header or file name) into a safe snake_case identifier. */
export function toIdentifier(raw: string, fallback: string): string {
  let s = raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  if (!s) s = fallback;
  if (/^[0-9]/.test(s)) s = `c_${s}`;
  return s;
}

/** Sanitize a CSV header row into unique column names. */
export function toColumnNames(headers: string[]): string[] {
  const seen = new Set<string>(["_id"]);
  return headers.map((h, i) => {
    const base = toIdentifier(h, `col_${i + 1}`);
    let name = base;
    for (let n = 2; seen.has(name); n++) name = `${base}_${n}`;
    seen.add(name);
    return name;
  });
}

export const isDatasetTable = (name: string) => /^csv_[a-z0-9_]{1,60}$/.test(name);

// Write/DDL keywords. (A statement starting with WITH can still be INSERT/UPDATE/DELETE/REPLACE,
// so we check the whole text, not just the first word.)
const FORBIDDEN =
  /\b(insert|update|delete|drop|alter|create|attach|detach|pragma|vacuum|reindex|load_extension|replace\s+into)\b/i;

/**
 * Validate that LLM-written SQL is a single read-only SELECT (or WITH ... SELECT).
 * Returns the cleaned statement or throws with a human-readable reason.
 */
export function assertReadOnlySelect(input: string): string {
  let sql = input.trim();
  // Strip markdown code fences the model may add.
  sql = sql.replace(/^```(?:sql)?\s*/i, "").replace(/```\s*$/, "").trim();
  // Remove comments.
  sql = sql.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim();
  // Allow one trailing semicolon, nothing else.
  sql = sql.replace(/;\s*$/, "").trim();

  if (!sql) throw new Error("Empty query");
  // Look for semicolons outside string literals.
  const withoutStrings = sql.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  if (withoutStrings.includes(";")) throw new Error("Only a single statement is allowed");
  if (!/^(select|with)\b/i.test(withoutStrings)) throw new Error("Only SELECT queries are allowed");
  const bad = withoutStrings.match(FORBIDDEN);
  if (bad) throw new Error(`Keyword not allowed: ${bad[0].toUpperCase()}`);
  if (/\b(sqlite_\w+|_cf_\w+|d1_migrations)\b/i.test(withoutStrings)) {
    throw new Error("System tables are not allowed");
  }
  return sql;
}
