// Loads one flat, de-identified table (one row per Strep A test) into the app's database,
// so "Ask the data" can answer questions in plain words.
// Usage: node scripts/load-ask-table.mjs https://hearts.beston.one   (or http://localhost:5173)
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:5173";

function csv(file) {
  const text = readFileSync(`data/${file}`, "utf8");
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const regions = new Map(csv("regions.csv").map((r) => [r.region_id, r]));
const communities = new Map(csv("communities.csv").map((c) => [c.community_id, c]));
const visits = new Map(csv("gas_visits.csv").map((v) => [v.visit_id, v]));
const treatment = new Map(csv("gas_treatment.csv").map((t) => [t.visit_id, t]));

const headers = ["visit_date", "month", "year", "community", "region", "remoteness", "test_type", "final_result", "first_result", "hours_to_result", "treated", "days_to_treatment", "rapid_testing_running", "diagnosis", "skin_sample_site", "collected_to_protocol"];
const rows = [];
for (const t of csv("gas_tests.csv")) {
  const v = visits.get(t.visit_id);
  const c = v && communities.get(v.community_id);
  if (!c) continue;
  const tr = treatment.get(t.visit_id);
  rows.push([
    v.visit_date, v.visit_date.slice(0, 7), v.visit_date.slice(0, 4), c.community_name, regions.get(c.region_id)?.health_region ?? c.region_id, c.remoteness,
    t.test_type === "PoCT" ? "Rapid test" : "Lab culture", t.result_2_if_repeat || t.result_1, t.result_1, t.result_turnaround_hours,
    tr && tr.days_to_treatment !== "" ? "Yes" : "No", tr?.days_to_treatment ?? "",
    c.poct_start_date && v.visit_date >= c.poct_start_date ? "Yes" : "No", v.diagnosis, t.skin_sample_site, t.collected_according_to_protocol,
  ]);
}

const post = async (path, json) => {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(json) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${res.status} ${body.error ?? ""}`);
  return body;
};

const table = await post("/api/datasets", { name: "Strep A tests", headers });
for (let i = 0; i < rows.length; i += 500) {
  await post(`/api/datasets/${table.name}/rows`, { rows: rows.slice(i, i + 500) });
  process.stdout.write(`\r${Math.min(i + 500, rows.length)} / ${rows.length}`);
}
console.log(`\nLoaded ${rows.length} rows into ${table.name}`);
