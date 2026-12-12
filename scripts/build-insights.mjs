// Turns the CSVs in data/ into one small JSON file the app reads (src/data/insights.json).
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
const participants = new Map(csv("gas_participants.csv").map((p) => [p.participant_id, p]));
const outcomes = new Map(csv("gas_outcomes.csv").map((o) => [o.visit_id, o]));
const ageBand = (dob, on) => {
  if (!dob) return "Not recorded";
  const age = (new Date(on) - new Date(dob)) / 31557600000;
  return age < 5 ? "0 to 4" : age < 15 ? "5 to 14" : age < 25 ? "15 to 24" : "25 and over";
};
const REASON = { "GAS impetigo": "Skin sores", "GAS Pharyngitis": "Sore throat" };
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
    visit: t.visit_id,
    // "Rapid testing running" is decided by the community's start date, not by which test a person got.
    // That way we compare places and months, not hand-picked patients.
    rapid: Boolean(com.poct_start_date) && v.visit_date >= com.poct_start_date,
    lab: t.lab_culture_result,
    first: t.result_1,
    community: com.community_id,
    region: com.region_id,
    poct: t.test_type === "PoCT",
    positive: final === DETECTED,
    valid: final === DETECTED || final === NOT,
    firstRunFailed: t.test_type === "PoCT" && t.result_1 !== DETECTED && t.result_1 !== NOT,
    deviation: t.collected_according_to_protocol === "No",
    hours: Number(t.result_turnaround_hours),
    days: tr && tr.days_to_treatment !== "" ? Number(tr.days_to_treatment) : null,
    age: ageBand(participants.get(v.participant_id)?.date_of_birth, v.visit_date),
    reason: REASON[v.diagnosis] ?? "Other",
    site: t.skin_sample_site || null,
    followed: outcomes.get(t.visit_id)?.follow_up_completed === "Yes",
    followNote: outcomes.get(t.visit_id)?.comments || null,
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
    hoursRapid: list.some((f) => f.poct) ? round(median(list.filter((f) => f.poct).map((f) => f.hours))) : null,
    hoursLab: list.some((f) => !f.poct) ? round(median(list.filter((f) => !f.poct).map((f) => f.hours))) : null,
    sameDay: pos.filter((f) => f.days === 0).length,
    treated: treated.length,
    days: round(median(treated.map((f) => f.days))),
    followed: pos.filter((f) => f.followed).length,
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

// Who was tested, over the last 12 full months (three months is too few to split this many ways).
const count = (list, key, order) => {
  const m = new Map();
  for (const f of list) if (f[key] != null) m.set(f[key], (m.get(f[key]) ?? 0) + 1);
  const keys = order ? order.filter((k) => m.has(k)) : [...m.keys()].sort((a, b) => m.get(b) - m.get(a));
  return keys.map((k) => ({ label: k, n: m.get(k) }));
};
const last12 = months.slice(-13, -1);
const popOf = new Map(communities.map((c) => [c.community_id, Number(c.population)]));

function scope(id, label, kind, list, extra = {}) {
  const year = list.filter((f) => last12.includes(f.month));
  const people = [...new Set(list.map((f) => f.community))].reduce((a, c) => a + (popOf.get(c) ?? 0), 0);
  const missed = year.filter((f) => f.valid && f.positive && !f.followed);
  extra = {
    ...extra,
    population: people,
    // Tests in the last 12 full months for every 1,000 people the clinics serve.
    perThousand: people ? round((year.length / people) * 1000) : null,
    who: {
      n: year.length,
      ages: count(year, "age", ["0 to 4", "5 to 14", "15 to 24", "25 and over", "Not recorded"]),
      reasons: count(year, "reason", ["Skin sores", "Sore throat", "Other"]),
      sites: count(year, "site"),
    },
    followUp: {
      positives: year.filter((f) => f.valid && f.positive).length,
      done: year.filter((f) => f.valid && f.positive && f.followed).length,
      notes: count(missed, "followNote").slice(0, 3),
    },
  };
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

// ---------- Silver: did rapid testing make a difference? ----------
const arf = csv("arf_episodes.csv").filter((e) => e.preceding_gas_visit_id);
const factByVisit = new Map(facts.map((f) => [f.visit, f]));
const arfFacts = arf.map((e) => factByVisit.get(e.preceding_gas_visit_id)).filter(Boolean);

function arm(list) {
  const pos = list.filter((f) => f.valid && f.positive);
  return {
    tests: list.length,
    positive: pos.length,
    hours: round(median(list.map((f) => f.hours))),
    sameDay: pos.filter((f) => f.days === 0).length,
    later: pos.filter((f) => f.days != null && f.days > 0).length,
    untreated: pos.filter((f) => f.days == null).length,
    days: round(median(pos.filter((f) => f.days != null).map((f) => f.days))),
  };
}
const fullMonths = months.slice(0, -1); // the last month is part-finished
const byArm = fullMonths.map((m) => {
  const inMonth = facts.filter((f) => f.month === m);
  return { month: m, rapid: arm(inMonth.filter((f) => f.rapid)), notYet: arm(inMonth.filter((f) => !f.rapid)) };
});
// Fair comparison: only months where both groups had at least 20 people with Strep A.
const overlap = byArm.filter((x) => x.rapid.positive >= 20 && x.notYet.positive >= 20).map((x) => x.month);
const inOverlap = facts.filter((f) => overlap.includes(f.month));

const timing = (f) => (f.days == null ? "untreated" : f.days === 0 ? "sameDay" : "later");
const positives = facts.filter((f) => f.valid && f.positive);
const arfByTiming = ["sameDay", "later", "untreated"].map((k) => ({
  timing: k,
  positives: positives.filter((f) => timing(f) === k).length,
  arf: arfFacts.filter((f) => timing(f) === k).length,
}));

// Rapid test against the lab, where the same sample went to both.
const both = facts.filter((f) => f.poct && f.lab && (f.first === DETECTED || f.first === NOT));
const agree = {
  both: both.length,
  bothFound: both.filter((f) => f.first === DETECTED && f.lab === DETECTED).length,
  bothClear: both.filter((f) => f.first === NOT && f.lab === NOT).length,
  rapidOnly: both.filter((f) => f.first === DETECTED && f.lab === NOT).length,
  labOnly: both.filter((f) => f.first === NOT && f.lab === DETECTED).length,
};

// Flags. Each rule is one sentence a person can check. Places are compared with their own past only.
const name = (id) => communities.find((c) => c.community_id === id).community_name;
const recent = fullMonths.slice(-12);
const quiet = [], shaky = [];
for (const c of communities) {
  const mine = facts.filter((f) => f.community === c.community_id);
  const count = fullMonths.map((m) => mine.filter((f) => f.month === m).length);
  fullMonths.forEach((m, i) => {
    if (i < 6 || !recent.includes(m)) return;
    const usual = median(count.slice(i - 6, i));
    if (usual >= 5 && count[i] <= usual * 0.3) quiet.push({ community: name(c.community_id), id: c.community_id, month: m, value: count[i], expected: usual });
  });
  for (const q of quarters.slice(-5, -1)) {
    const inQ = mine.filter((f) => quarterOf(f.month) === q);
    const rapidTests = inQ.filter((f) => f.poct);
    const failed = rapidTests.filter((f) => f.firstRunFailed).length;
    if (rapidTests.length >= 10 && failed / rapidTests.length >= 0.15)
      shaky.push({ community: name(c.community_id), id: c.community_id, period: q, rule: "failed", value: failed, of: rapidTests.length });
    const dev = inQ.filter((f) => f.deviation).length;
    if (inQ.length >= 10 && dev / inQ.length >= 0.15)
      shaky.push({ community: name(c.community_id), id: c.community_id, period: q, rule: "deviation", value: dev, of: inQ.length });
  }
}
// Before and after, in the same places: months counted from each community's own start date.
// Month 0 (the start month itself) is mixed, so it is left out.
const monthIndex = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7);
const startOf = new Map(communities.filter((c) => c.poct_start_date).map((c) => [c.community_id, c.poct_start_date.slice(0, 7)]));
const rel = (f) => (startOf.has(f.community) ? monthIndex(f.month) - monthIndex(startOf.get(f.community)) : null);
const beforeAfter = [];
for (let r = -9; r <= 9; r++) {
  if (r === 0) continue;
  beforeAfter.push({ rel: r, ...arm(facts.filter((f) => rel(f) === r)) });
}
const window6 = (lo, hi) => arm(facts.filter((f) => rel(f) != null && rel(f) >= lo && rel(f) <= hi));
const ownPast = { places: startOf.size, before: window6(-6, -1), after: window6(1, 6) };

const byName = (a, b) => a.community.localeCompare(b.community) || String(a.month ?? a.period).localeCompare(String(b.month ?? b.period));

const silver = {
  overlap,
  all: { rapid: arm(facts.filter((f) => f.rapid)), notYet: arm(facts.filter((f) => !f.rapid)) },
  fair: { rapid: arm(inOverlap.filter((f) => f.rapid)), notYet: arm(inOverlap.filter((f) => !f.rapid)) },
  byArm,
  beforeAfter,
  ownPast,
  arf: { linked: arfFacts.length, rapid: arfFacts.filter((f) => f.rapid).length, notYet: arfFacts.filter((f) => !f.rapid).length, byTiming: arfByTiming },
  agree,
  quiet: quiet.sort(byName),
  shaky: shaky.sort(byName),
  partialMonth: months.at(-1),
};

// ---------- The analyser's own messages (raw HL7), parsed here rather than trusting the ready-made CSV ----------
function parseHl7(text) {
  const seg = (name, nth = 0) => text.split("\n").filter((l) => l.startsWith(name + "|"))[nth]?.split("|") ?? [];
  const msh = seg("MSH"), pid = seg("PID"), obr = seg("OBR"), run = seg("NTE", 0), note = seg("NTE", 1);
  const head = seg("OBX", 0), res = seg("OBX", 1), ct = seg("OBX", 2);
  const kv = Object.fromEntries((run[3] ?? "").split(";").map((p) => p.split("=")));
  const t = head[19] ?? msh[6] ?? "";
  return {
    id: msh[9], sample: pid[3], assay: obr[4], operator: obr[34],
    device: kv.Device, lot: kv.TubeLot, tubeExpiry: kv.TubeExp, software: kv.Version,
    time: t ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}Z` : null,
    result: res[5], ct: ct[5] && ct[5] !== '""' ? Number(ct[5]) : null,
    abort: (note[3] ?? "").split(";").map((x) => x.trim()).find((x) => x.startsWith("Aborted")) ?? null,
  };
}
const rawMessages = readFileSync("data/gas_poct_hl7_messages.txt", "utf8").split(/\n\s*\n/).map((m) => m.trim()).filter((m) => m.startsWith("MSH|"));
const msgs = rawMessages.map(parseHl7);
const runById = new Map(runs.map((r) => [r.message_control_id, r]));
const clinicOfDevice = Object.fromEntries(runs.map((r) => [r.device_serial, r.clinic_name]));
const FAIL = new Set(["Invalid", "Indeterminate", "Aborted"]);
const tally = (list, key) => count(list.map((m) => ({ k: m[key] })), "k");
const bySample = new Map();
for (const m of msgs) bySample.set(m.sample, [...(bySample.get(m.sample) ?? []), m]);
const repeats = [...bySample.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => a.time.localeCompare(b.time)));
const failedFirst = [...bySample.values()].filter((g) => FAIL.has(g.sort((a, b) => a.time.localeCompare(b.time))[0].result));
const lots = [...new Set(msgs.map((m) => m.lot))].sort().map((lot) => {
  const mine = msgs.filter((m) => m.lot === lot);
  return { lot, runs: mine.length, failed: mine.filter((m) => FAIL.has(m.result)).length, from: mine.map((m) => m.time).sort()[0].slice(0, 7) };
});
const machineQuarters = quarters.map((q) => {
  const mine = msgs.filter((m) => quarterOf(m.time.slice(0, 7)) === q);
  return { period: q, runs: mine.length, failed: mine.filter((m) => FAIL.has(m.result)).length };
}).filter((q) => q.runs > 0);
const pick = (want) => rawMessages[msgs.findIndex((m) => m.result === want && m.time > "2025-06")];
const machines = {
  messages: msgs.length,
  matched: msgs.filter((m) => runById.has(m.id) && runById.get(m.id).interpretation === m.result).length,
  devices: new Set(msgs.map((m) => m.device)).size,
  results: tally(msgs, "result"),
  aborts: tally(msgs.filter((m) => m.abort), "abort"),
  failedFirst: failedFirst.length,
  repeated: repeats.length,
  repeatWorked: repeats.filter((g) => !FAIL.has(g.at(-1).result)).length,
  repeatMinutes: round(median(repeats.map((g) => (new Date(g.at(-1).time) - new Date(g[0].time)) / 60000)), 0),
  lots,
  quarters: machineQuarters,
  clinicOfDevice,
  samples: [
    { label: "Strep A found", text: pick("Detected") },
    { label: "Not found", text: pick("Not Detected") },
    { label: "Run failed", text: pick("Invalid") },
    { label: "Run stopped", text: pick("Aborted") },
  ],
};

// ---------- The run sheet: an outreach day, stop by stop ----------
// "Today" is the last day in the data. Everything is counts per clinic: no names, no priority order of people.
const TODAY = [...visits.values()].map((v) => v.visit_date).sort().at(-1);
const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000).toISOString().slice(0, 10);
const allCommunities = csv("communities.csv");
const patientCommunity = new Map(csv("patients.csv").map((p) => [p.patient_id, p.community_id]));
const inj = new Map(allCommunities.map((c) => [c.community_id, { due: 0, late: 0, sched: 0, onTime: 0, schedPrev: 0, onTimePrev: 0 }]));
for (const d of csv("prophylaxis_doses.csv")) {
  const x = inj.get(patientCommunity.get(d.patient_id));
  if (!x) continue;
  const day = d.scheduled_date;
  if (day > TODAY && day <= addDays(TODAY, 14)) x.due++; // due in the next fortnight
  if (day > addDays(TODAY, -28) && day <= TODAY && d.status === "Missed") x.late++; // due in the last four weeks, not given
  if (day > addDays(TODAY, -365) && day <= TODAY) { x.sched++; if (d.status === "Given") x.onTime++; }
  if (day > addDays(TODAY, -730) && day <= addDays(TODAY, -365)) { x.schedPrev++; if (d.status === "Given") x.onTimePrev++; }
}
// Follow-ups still open: Strep A found in the last six weeks, follow-up not marked done.
const open = new Map();
for (const t of tests) {
  const v = visits.get(t.visit_id);
  if (!v || v.visit_date <= addDays(TODAY, -42)) continue;
  if ((t.result_2_if_repeat || t.result_1) !== DETECTED) continue;
  if (outcomes.get(t.visit_id)?.follow_up_completed === "Yes") continue;
  const p = participants.get(v.participant_id);
  // The job follows the person: it sits with the clinic where they are staying now.
  const at = p?.community_currently_staying_in || v.community_id;
  const o = open.get(at) ?? { n: 0, visitors: 0 };
  o.n++;
  if (p && p.community_currently_staying_in !== p.community_of_residence) o.visitors++;
  open.set(at, o);
}
const km = (a, b) => {
  const R = 6371, r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const lastDetected = new Map();
rawMessages.forEach((raw, i) => { const m = msgs[i]; if (m.result === "Detected") lastDetected.set(clinicOfDevice[m.device], raw); });
const runRegions = [...new Set(communities.map((c) => c.region_id))].sort().map((rid) => {
  let left = communities.filter((c) => c.region_id === rid).map((c) => ({
    id: c.community_id, name: c.community_name, clinic: c.clinic_name, lat: +c.lat, lon: +c.lon, people: +c.population,
    ...inj.get(c.community_id), open: open.get(c.community_id)?.n ?? 0, visitors: open.get(c.community_id)?.visitors ?? 0,
    message: lastDetected.get(c.clinic_name) ?? null,
  }));
  // Order the stops as a simple drive: start at the biggest place, then always go to the nearest one left.
  left.sort((a, b) => b.people - a.people);
  const stops = [left.shift()];
  while (left.length) {
    const here = stops.at(-1);
    left.sort((a, b) => km(here, a) - km(here, b));
    stops.push(left.shift());
  }
  stops.forEach((s, i) => (s.kmFromLast = i ? Math.round(km(stops[i - 1], s)) : 0));
  return { id: rid, label: regionLabel(rid), stops };
});
const run = { today: TODAY, regions: runRegions };

// ---------- Machine health: one record per analyser, and the latest messages as a feed ----------
// Rules, in plain words: "gone quiet" = no message for more than 21 days. "Needs a look" = 3 or more failed runs
// making up 10% or more of the last 90 days, or any run on a cartridge past its expiry date.
{
  const seenIds = new Set();
  const uniq = msgs.filter((m) => m.time && m.id && !seenIds.has(m.id) && seenIds.add(m.id)).sort((a, b) => a.time.localeCompare(b.time));
  const end = new Date(TODAY + "T23:59:59Z");
  const daysAgo = (t) => Math.floor((end - new Date(t)) / 86400000);
  const firstOfSample = new Map();
  for (const m of uniq) if (!firstOfSample.has(m.sample)) firstOfSample.set(m.sample, m.id);
  const digits = (x) => (x ?? "").replace(/\D/g, "").slice(0, 8);
  const pastExpiry = (m) => digits(m.tubeExpiry) && digits(m.tubeExpiry) < digits(m.time);
  const fleet = [...new Set(uniq.map((m) => m.device))].map((device) => {
    const mine = uniq.filter((m) => m.device === device);
    const recent = mine.filter((m) => daysAgo(m.time) <= 90);
    const failed = recent.filter((m) => FAIL.has(m.result));
    const expired = recent.filter(pastExpiry).length;
    const last = mine.at(-1);
    const silentDays = daysAgo(last.time);
    const reasons = [];
    // Quiet depends on how busy the machine usually is: longer than 3 of its usual gaps, and never less than 21 days.
    const yearRuns = mine.filter((m) => daysAgo(m.time) <= 365).length;
    const quietAfter = Math.max(21, Math.round((3 * 365) / Math.max(yearRuns, 1)));
    const quiet = silentDays > quietAfter;
    if (quiet) reasons.push(`No message for ${silentDays} days. That is longer than 3 of its usual gaps.`);
    if (failed.length >= 3 && failed.length / recent.length >= 0.1) reasons.push(`${failed.length} of ${recent.length} runs failed in the last 90 days.`);
    if (expired) reasons.push(`${expired} ${expired === 1 ? "run" : "runs"} in the last 90 days used a cartridge past its expiry date.`);
    const weeks = Array.from({ length: 12 }, (_, i) => {
      const w = mine.filter((m) => Math.floor(daysAgo(m.time) / 7) === 11 - i);
      return [w.length, w.filter((m) => FAIL.has(m.result)).length];
    });
    return {
      device, clinic: clinicOfDevice[device] ?? "Unknown clinic", software: last.software, lot: last.lot, tubeExpiry: last.tubeExpiry,
      runs: mine.length, recent: recent.length, failed: failed.length, expired, lastTime: last.time, lastResult: last.result, silentDays,
      status: quiet ? "silent" : reasons.length ? "check" : "ok", reasons, weeks,
      aborts: tally(recent.filter((m) => m.abort), "abort"),
    };
  }).sort((a, b) => a.clinic.localeCompare(b.clinic));
  const recentAll = uniq.filter((m) => daysAgo(m.time) <= 90);
  machines.fleet = fleet;
  machines.feed = uniq.slice(-60).map((m) => ({ time: m.time, clinic: clinicOfDevice[m.device] ?? "Unknown clinic", device: m.device, result: m.result, ct: m.ct, abort: m.abort, lot: m.lot, repeat: firstOfSample.get(m.sample) !== m.id }));
  machines.summary = {
    today: TODAY, total: fleet.length,
    ok: fleet.filter((f) => f.status === "ok").length, check: fleet.filter((f) => f.status === "check").length, silent: fleet.filter((f) => f.status === "silent").length,
    runs90: recentAll.length, failed90: recentAll.filter((m) => FAIL.has(m.result)).length, expired90: recentAll.filter(pastExpiry).length,
    aborts90: tally(recentAll.filter((m) => m.abort), "abort"), results90: tally(recentAll, "result"),
    duplicates: msgs.length - uniq.length, versions: tally(fleet, "software"),
  };
  console.log("machines", JSON.stringify(machines.summary));
}

mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/insights.json", JSON.stringify({ latestMonths, yearAgoMonths, last12, silver, machines, run, source: "Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).", months, scopes }));
console.log(`insights.json: ${scopes.length} scopes, ${months.length} months, ${facts.length} tests`);
