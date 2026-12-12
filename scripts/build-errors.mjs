// Turns the CSVs in data/ into src/data/errors.json, the one file the Error logistics tab reads.
// It lists every data problem we found and what we did with it. Flag, don't fix: nothing here is corrected.
// Counts per community only. No participant or patient ids, names or dates of birth are written out.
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

const regions = new Map(csv("regions.csv").map((r) => [r.region_id, r]));
const communities = csv("communities.csv");
const visits = new Map(csv("gas_visits.csv").map((v) => [v.visit_id, v]));
const tests = csv("gas_tests.csv");
const testById = new Map(tests.map((t) => [t.test_id, t]));
const treatment = new Map(csv("gas_treatment.csv").map((t) => [t.visit_id, t]));
const outcomes = csv("gas_outcomes.csv");
const runs = csv("gas_poct_runs.csv");
const patients = new Map(csv("patients.csv").map((p) => [p.patient_id, p]));
const episodes = csv("arf_episodes.csv");
const communityOfVisit = (id) => visits.get(id)?.community_id ?? "";

const issues = [];
const nameOf = new Map(communities.map((c) => [c.community_id, c.community_name]));
// Each record carries its community and its data-row IDs only (visit, test, message, episode, tube). Never a person's ID.
function issue(id, kind, title, unit, found, done, affects, recs, count) {
  const byCommunity = {};
  let rows = 0;
  for (const r of recs) {
    const n = r.n ?? 1;
    rows += n;
    if (r.community) byCommunity[r.community] = (byCommunity[r.community] ?? 0) + n;
  }
  const records = recs
    .filter((r) => r.community)
    .map((r) => ({ c: r.community, ids: r.ids, ...(r.extra ? { x: r.extra } : {}) }))
    .sort((a, b) => (nameOf.get(a.c) ?? "").localeCompare(nameOf.get(b.c) ?? "") || String(a.ids[0]).localeCompare(String(b.ids[0])));
  issues.push({ id, kind, title, count: count ?? rows, rows, unit, communities: Object.keys(byCommunity).length, found, done, affects, byCommunity, records });
}

// B1: analyser messages sent twice.
const msgCount = new Map();
for (const line of readFileSync("data/gas_poct_hl7_messages.txt", "utf8").split("\n")) {
  if (!line.startsWith("MSH|")) continue;
  const id = line.split("|")[9];
  msgCount.set(id, (msgCount.get(id) ?? 0) + 1);
}
const runByMsg = new Map(runs.map((r) => [r.message_control_id, r]));
const twice = [...msgCount].filter(([, n]) => n > 1).map(([id]) => id);
issue("B1", "duplicate", "Analyser messages sent twice", "messages",
  `${twice.length} analyser results were sent twice by the machine. Each pair is an exact copy.`,
  "Counted once. This is the only automatic fix in the app. Our test numbers come from the tests table, so nothing was counted twice.",
  "Nothing counted twice", twice.map((id) => ({ community: communityOfVisit(runByMsg.get(id)?.visit_id), ids: [id, runByMsg.get(id)?.test_id].filter(Boolean) })));

// B2: same person, same clinic, same day.
const sameDay = new Map();
for (const v of visits.values()) {
  const k = `${v.participant_id}|${v.visit_date}`;
  sameDay.set(k, [...(sameDay.get(k) ?? []), v]);
}
const pairs = [...sameDay.values()].filter((g) => g.length > 1);
issue("B2", "duplicate", "Same person, same clinic, same day", "pairs of visits",
  `${pairs.length} people have two visits on the same day at the same clinic. It may be one visit entered twice, or two real visits.`,
  "Both kept. Nothing merged. A person who knows the clinic should decide.",
  "None. Both visits stay in the counts", pairs.map((g) => ({ community: g[0].community_id, n: g.length, ids: g.map((v) => v.visit_id), extra: new Set(g.map((v) => v.diagnosis)).size === 1 ? "same diagnosis" : "different diagnosis" })), pairs.length);

// B3: analyser tube ID used on more than one test.
const tubes = new Map();
for (const r of runs) if (r.tube_id) tubes.set(r.tube_id, [...(tubes.get(r.tube_id) ?? []), r]);
const reused = [...tubes.values()].filter((g) => g.length > 1);
issue("B3", "duplicate", "Analyser tube label used on more than one test", "tube labels",
  `${reused.length} tube labels appear on more than one test. Tubes are single-use, so the label was probably reused or mistyped.`,
  "Kept. We never use the tube label to match records, so it doesn't affect any number.",
  "None", reused.flatMap((g) => g.map((r) => ({ community: communityOfVisit(r.visit_id), ids: [`tube ${r.tube_id}`, r.test_id] }))), reused.length);

// R1: impetigo diagnosed, but no skin sores recorded.
issue("R1", "contradiction", "Impetigo diagnosed, but no skin sores recorded", "visits",
  "The diagnosis says skin sores (impetigo), but the sores field says there were none.",
  "Kept as recorded. The diagnosis is trusted; the sores field may be wrong. Please check.",
  "None", [...visits.values()].filter((v) => v.diagnosis === "GAS impetigo" && v.skin_sores_present === "No").map((v) => ({ community: v.community_id, ids: [v.visit_id] })));

// R2: "Sores healing well", but follow-up not marked done.
issue("R2", "contradiction", "“Sores healing well”, but follow-up not marked done", "records",
  "The comment says the sores are healing well, which suggests someone followed up, but the follow-up is marked as not done.",
  "Still counted as an open follow-up. We never close one automatically.",
  "Counted as open follow-ups", outcomes.filter((o) => o.comments === "Sores healing well" && o.follow_up_completed === "No").map((o) => ({ community: communityOfVisit(o.visit_id), ids: [o.visit_id] })));

// R3: adverse event reported, but its log is not completed.
issue("R3", "contradiction", "Adverse event reported, but its log is not completed", "records",
  "An adverse event was reported, but the adverse event log is not marked as completed.",
  "Kept. The log should be completed by the clinic.",
  "None", outcomes.filter((o) => o.adverse_event_reported === "Yes" && o.adverse_event_log_completed !== "Yes").map((o) => ({ community: communityOfVisit(o.visit_id), ids: [o.visit_id] })));

// R4: negative rapid test, but recorded as treated for Strep A.
const r4 = tests.filter((t) => t.test_type === "PoCT" && (t.result_2_if_repeat || t.result_1) === "Strep A not detected" && treatment.get(t.visit_id)?.treatment_administered);
issue("R4", "contradiction", "Negative rapid test, but recorded as treated for Strep A", "tests",
  `${r4.length} rapid tests were negative within the hour, yet the person was recorded as treated for Strep A the same day.`,
  "Kept. Not counted as ‘Strep A treated’. It may be a clinical judgement (for example sores that looked infected), so check, don't assume an error.",
  "Not counted as Strep A treated", r4.map((t) => ({ community: communityOfVisit(t.visit_id), ids: [t.test_id] })));

// R5: acute rheumatic fever before age 3.
const r5 = episodes.filter((e) => e.age_at_onset !== "" && Number(e.age_at_onset) < 3);
issue("R5", "contradiction", "Acute rheumatic fever before age 3", "episodes",
  "Acute rheumatic fever almost never starts before age 3, so these ages are probably wrong.",
  "Kept and flagged. Not used in any number on the Heatmap, Calls or Read-out.",
  "Not used in any number", r5.map((e) => ({ community: patients.get(e.patient_id)?.community_id ?? "", ids: [e.episode_id] })));

const notes = [
  ["N1", "Half a month at the end", "Strep A data stops on 15 Dec 2025, so December 2025 is never compared or flagged as quiet."],
  ["N2", "Two extract dates", "The injection register runs to 31 Dec 2025, but doses due from about 3 Dec are only in the file if already given. That is why the Heatmap is as of 16 Nov 2025."],
  ["N3", "Injection status settles late", "An injection's status is only final 28 days after its due date, so the Heatmap counts “not given yet” from the date given instead."],
  ["N4", "Follow-ups have no completion date", "So the Heatmap leaves them out of “compared with its usual”."],
  ["N5", "Analyser runs with no answer", "308 of 6,200 runs (5.0%) were invalid, indeterminate or aborted, and 30 tests still had no valid result after a repeat. Never counted as negative. Flagged per clinic under Did rapid testing help."],
  ["N6", "Swabs not collected to protocol", "649 tests (5.6%). Kept in all counts, and flagged per clinic and quarter under Did rapid testing help."],
  ["N7", "Thin linkage", "Only 349 of 8,133 people in the Strep A program link to the register, and 49 rheumatic fever episodes link to a test, so we make no claim that testing prevented rheumatic fever."],
  ["N8", "Treated before the lab result", "447 lab-culture tests that came back negative had treatment started before the result arrived, 2 to 5 days later. That is normal practice, not an error, and is not flagged red."],
  ["N9", "Unclear field", "“Repeat rapid test performed” is Yes on 578 records, but only 27 tests have a repeat result. We read it as a repeat test at a later visit. Not used in any number."],
  ["N10", "Register entry dates", "Register entries are always 0 to 14 days after diagnosis. Real notification is often much slower, so don't use this data to judge delays."],
  ["N11", "Indigenous status categories", "There are 5 categories in the Strep A program and 2 in the register. They are compared like with like, never converted."],
].map(([id, title, text]) => ({ id, kind: "note", title, text }));

const visitsIn = new Map();
for (const v of visits.values()) visitsIn.set(v.community_id, (visitsIn.get(v.community_id) ?? 0) + 1);
const sumKind = (c, kind) => issues.filter((i) => i.kind === kind).reduce((n, i) => n + (i.byCommunity[c] ?? 0), 0);
const places = communities
  .map((c) => ({ id: c.community_id, name: c.community_name, clinic: c.clinic_name, regionId: c.region_id, regionLabel: regions.get(c.region_id)?.health_region ?? c.region_id, visits: visitsIn.get(c.community_id) ?? 0, blue: sumKind(c.community_id, "duplicate"), red: sumKind(c.community_id, "contradiction") }))
  .sort((a, b) => a.name.localeCompare(b.name));

writeFileSync("src/data/errors.json", JSON.stringify({ built: new Date().toISOString().slice(0, 10), source: "Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).", issues, notes, communities: places }));

console.log(`Messages: ${[...msgCount.values()].reduce((a, b) => a + b, 0)}, unique ${msgCount.size}`);
for (const i of issues) console.log(`${i.id} ${i.count} ${i.unit}${i.rows !== i.count ? ` / ${i.rows} rows` : ""} (${i.communities} communities)`);
const rowsOf = (kind) => issues.filter((i) => i.kind === kind).reduce((n, i) => n + i.rows, 0);
console.log(`Blue rows ${rowsOf("duplicate")} · Red rows ${rowsOf("contradiction")}`);
