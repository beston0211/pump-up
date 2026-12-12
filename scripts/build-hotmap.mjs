// Turns the CSVs in data/ into src/data/hotmap.json, the one file the Workload map tab reads.
//
// Rules we follow:
// - Dot size = tasks to do (injections due, injections not given yet, Strep A follow-ups open). Never disease numbers.
// - Dot colour = this community's injection workload now against its own last 12 four-weekly snapshots.
// - Communities are never ranked or compared with each other. The file is sorted A to Z by name.
import { readFileSync, writeFileSync } from "node:fs";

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

// The register extract ends 31 Dec 2025, but injections scheduled from about 3 Dec 2025 are only in the file if already given
// (pending and missed doses are not there yet). So any date after mid-November undercounts work. 16 Nov 2025 is the last date
// where the next 14 days of scheduled injections are complete.
const AS_OF = "2025-11-16";
const SNAPSHOTS = 12;

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Poisson: P(X <= k) with mean m, summed in log space so big numbers don't overflow.
function poissonCdf(k, m) {
  if (k < 0) return 0;
  if (m <= 0) return 1;
  let sum = 0, logTerm = -m; // log P(X = 0)
  for (let i = 0; i <= k; i++) {
    if (i > 0) logTerm += Math.log(m) - Math.log(i);
    sum += Math.exp(logTerm);
  }
  return Math.min(1, sum);
}
function band(now, usual) {
  if (usual < 3) return "nohistory";
  if (1 - poissonCdf(now - 1, usual) < 0.01) return "busier"; // P(X >= now)
  if (poissonCdf(now, usual) < 0.01) return "quieter"; // P(X <= now)
  return "usual";
}

const regions = new Map(csv("regions.csv").map((r) => [r.region_id, r]));
const communities = csv("communities.csv");
const patients = new Map(csv("patients.csv").map((p) => [p.patient_id, p]));

// Injections: keep only what the snapshots need (community, dates, and when the patient died, if they did).
const earliest = addDays(AS_OF, -28 * SNAPSHOTS - 28);
const doses = [];
for (const d of csv("prophylaxis_doses.csv")) {
  if (d.scheduled_date <= earliest) continue;
  const p = patients.get(d.patient_id);
  if (!p || !p.community_id) continue;
  doses.push({ c: p.community_id, s: d.scheduled_date, g: d.given_date, dead: p.death_date });
}

/** Injection workload per community at a reference date. Uses given_date, not status, so nothing leaks from the future. */
function injections(ref) {
  const from = addDays(ref, -28), to = addDays(ref, 14);
  const out = new Map();
  for (const d of doses) {
    if (d.s <= from || d.s > to) continue;
    if (d.dead && d.dead <= ref) continue;
    const e = out.get(d.c) ?? { due: 0, notYet: 0 };
    if (d.s > ref) e.due++;
    else if (!d.g || d.g > ref) e.notYet++;
    out.set(d.c, e);
  }
  return out;
}

// Strep A follow-ups still open at AS_OF, counted where the person is staying now (the rule the Calls tab uses).
const DETECTED = "Strep A detected";
const visits = new Map(csv("gas_visits.csv").map((v) => [v.visit_id, v]));
const participants = new Map(csv("gas_participants.csv").map((p) => [p.participant_id, p]));
const outcomes = new Map(csv("gas_outcomes.csv").map((o) => [o.visit_id, o]));
const followFrom = addDays(AS_OF, -42);
const positiveVisits = new Set();
for (const t of csv("gas_tests.csv")) {
  if ((t.result_2_if_repeat || t.result_1) !== DETECTED) continue;
  const v = visits.get(t.visit_id);
  if (!v || v.visit_date <= followFrom || v.visit_date > AS_OF) continue;
  if (outcomes.get(t.visit_id)?.follow_up_completed === "Yes") continue;
  positiveVisits.add(t.visit_id);
}
const followOpen = new Map();
for (const id of positiveVisits) {
  const v = visits.get(id);
  const where = participants.get(v.participant_id)?.community_currently_staying_in || v.community_id;
  followOpen.set(where, (followOpen.get(where) ?? 0) + 1);
}

const now = injections(AS_OF);
const past = Array.from({ length: SNAPSHOTS }, (_, i) => injections(addDays(AS_OF, -28 * (SNAPSHOTS - i)))); // oldest first

const out = communities
  .map((c) => {
    const inj = now.get(c.community_id) ?? { due: 0, notYet: 0 };
    const history = past.map((m) => {
      const e = m.get(c.community_id);
      return e ? e.due + e.notYet : 0;
    });
    const inProgram = c.in_gas_trial === "Yes";
    const open = inProgram ? (followOpen.get(c.community_id) ?? 0) : 0;
    const work = inj.due + inj.notYet;
    const usual = median(history);
    const region = regions.get(c.region_id);
    return {
      id: c.community_id, name: c.community_name, clinic: c.clinic_name,
      regionId: c.region_id, regionLabel: region?.health_region ?? c.region_id, jurisdiction: region?.jurisdiction ?? "",
      lat: Number(c.lat), lon: Number(c.lon), inProgram,
      injDue: inj.due, injNotYet: inj.notYet, followOpen: open, tasks: work + open,
      work, usual, band: band(work, usual), history,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

writeFileSync("src/data/hotmap.json", JSON.stringify({ asOf: AS_OF, source: "Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).", communities: out }));

const sum = (k) => out.reduce((n, c) => n + c[k], 0);
const bands = {};
for (const c of out) bands[c.band] = (bands[c.band] ?? 0) + 1;
console.log(`Communities: ${out.length} (with lat/lon: ${out.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon)).length})`);
console.log(`As of ${AS_OF}: injDue ${sum("injDue")} · injNotYet ${sum("injNotYet")} · followOpen ${sum("followOpen")} · tasks ${sum("tasks")}`);
console.log(`Tasks per community: smallest ${Math.min(...out.map((c) => c.tasks))}, largest ${Math.max(...out.map((c) => c.tasks))}`);
console.log(`Bands: ${JSON.stringify(bands)}`);
