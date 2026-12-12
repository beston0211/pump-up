// Turns the synthetic CSVs in data/ into one small JSON file the app reads (src/data/insights.json).
// Every number on the clinic page comes from here, so this file is "the working".
//
// Rules we follow:
// - A test's final result is result_2_if_repeat if present, otherwise result_1 (dataset README).
// - Positivity = detected / (detected + not detected). Runs that never gave a valid answer are counted apart.
// - Time to result uses the median, because a few very slow results would drag an average.
// - "Treated same day" = positives with days_to_treatment = 0, out of all positives.
// - Communities are never ranked or scored. Each is only compared with its own earlier months.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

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
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (n, d = 1) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

const regions = csv("regions.csv");
const communities = csv("communities.csv").filter((c) => c.in_gas_trial === "Yes");
const visits = new Map(csv("gas_visits.csv").map((v) => [v.visit_id, v]));
const treatment = new Map(csv("gas_treatment.csv").map((t) => [t.visit_id, t]));
const tests = csv("gas_tests.csv");
const runs = csv("gas_poct_runs.csv");
const runsByTest = new Map();
for (const r of runs) runsByTest.set(r.test_id, [...(runsByTest.get(r.test_id) ?? []), r]);

const DETECTED = "Strep A detected";
const NOT = "Strep A not detected";

// One flat fact per test.
const facts = [];
for (const t of tests) {
  const v = visits.get(t.visit_id);
  if (!v) continue;
  const com = communities.find((c) => c.community_id === v.community_id);
  if (!com) continue;
  const final = t.result_2_if_repeat || t.result_1;
  const tr = treatment.get(t.visit_id);
  facts.push({
    month: v.visit_date.slice(0, 7),
    community: com.community_id,
    region: com.region_id,
    poct: t.test_type === "PoCT",
    positive: final === DETECTED,
    valid: final === DETECTED || final === NOT,
    firstRunFailed: t.test_type === "PoCT" && t.result_1 !== DETECTED && t.result_1 !== NOT,
    deviation: t.collected_according_to_protocol === "No",
    hours: Number(t.result_turnaround_hours),
    days: tr && tr.days_to_treatment !== "" ? Number(tr.days_to_treatment) : null,
  });
}

const months = [...new Set(facts.map((f) => f.month))].sort();

function summarise(list) {
  const valid = list.filter((f) => f.valid);
  const pos = valid.filter((f) => f.positive);
  const treated = pos.filter((f) => f.days != null);
  return {
    tests: list.length,
    valid: valid.length,
    positive: pos.length,
    poct: list.filter((f) => f.poct).length,
    hours: round(median(list.map((f) => f.hours))),
    sameDay: pos.filter((f) => f.days === 0).length,
    treated: treated.length,
    days: round(median(treated.map((f) => f.days))),
    firstRunFailed: list.filter((f) => f.firstRunFailed).length,
    deviations: list.filter((f) => f.deviation).length,
  };
}

// The last month in the data is part-finished, so "latest" is the three full months before it.
// It is compared with the same three months a year earlier, which keeps the wet season out of the comparison.
const shift = (m, by) => {
  const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};
const lastFull = shift(months.at(-1), -1);
const latestMonths = [shift(lastFull, -2), shift(lastFull, -1), lastFull];
const yearAgoMonths = latestMonths.map((m) => shift(m, -12));
const quarterOf = (m) => `${m.slice(0, 4)} Q${Math.floor((+m.slice(5, 7) - 1) / 3) + 1}`;
const quarters = [...new Set(months.map(quarterOf))];

function scope(id, label, kind, list, extra = {}) {
  const group = (keys, keyOf) => {
    const map = new Map(keys.map((k) => [k, []]));
    for (const f of list) map.get(keyOf(f.month))?.push(f);
    return keys.map((k) => ({ period: k, ...summarise(map.get(k)) }));
  };
  return {
    id, label, kind, ...extra,
    total: summarise(list),
    latest: summarise(list.filter((f) => latestMonths.includes(f.month))),
    yearAgo: summarise(list.filter((f) => yearAgoMonths.includes(f.month))),
    months: group(months, (m) => m),
    quarters: group(quarters, quarterOf),
  };
}

const regionLabel = (id) => regions.find((r) => r.region_id === id)?.health_region ?? id;
const scopes = [scope("all", "All communities", "all", facts)];
for (const id of [...new Set(communities.map((c) => c.region_id))].sort()) {
  scopes.push(scope(id, regionLabel(id), "region", facts.filter((f) => f.region === id)));
}
for (const c of [...communities].sort((a, b) => a.community_name.localeCompare(b.community_name))) {
  scopes.push(
    scope(c.community_id, c.community_name, "community", facts.filter((f) => f.community === c.community_id), {
      region: c.region_id,
      clinic: c.clinic_name,
      poctStart: c.poct_start_date || null,
    }),
  );
}

mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/insights.json", JSON.stringify({ latestMonths, yearAgoMonths, source: "Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0). Every record is made up.", months, scopes }));
console.log(`insights.json: ${scopes.length} scopes, ${months.length} months, ${facts.length} tests`);
