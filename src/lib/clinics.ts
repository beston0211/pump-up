import { insights, monthName, type Scope, type Summary } from "./insights";
import { saveEntry } from "./outbox";

/**
 * The coordinator's view: one record per clinic, with what is outstanding and what to raise on a call.
 * Counts only. No names of patients, and clinics are never ranked by their numbers.
 */
interface Stop { id: string; name: string; clinic: string; lat: number; lon: number; due: number; late: number; sched: number; onTime: number; schedPrev: number; onTimePrev: number; open: number; visitors: number }
interface Extra {
  run: { today: string; regions: { id: string; label: string; stops: Stop[] }[] };
  silver: {
    quiet: { id: string; month: string; value: number; expected: number }[];
    shaky: { id: string; period: string; rule: "failed" | "deviation"; value: number; of: number }[];
  };
}
const x = insights as unknown as Extra;
export const TODAY = x.run.today;

export interface Clinic {
  id: string;
  name: string;
  clinic: string;
  region: string;
  regionLabel: string;
  lat: number;
  lon: number;
  open: number;
  visitors: number;
  late: number;
  due: number;
  onTime: number | null;
  onTimeBefore: number | null;
  quiet: Extra["silver"]["quiet"];
  shaky: Extra["silver"]["shaky"];
  latest: Summary;
  points: Point[];
}
export type PointKind = "followup" | "visitor" | "untreated" | "late" | "due" | "quiet" | "machine" | "training" | "thanks";
export interface Point { kind: PointKind; text: string }

const share = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

export const clinics: Clinic[] = x.run.regions
  .flatMap((r) =>
    r.stops.map((s) => {
      const scope = insights.scopes.find((sc: Scope) => sc.id === s.id)!;
      const quiet = x.silver.quiet.filter((q) => q.id === s.id);
      const shaky = x.silver.shaky.filter((q) => q.id === s.id);
      const untreated = scope.latest.positive - scope.latest.treated;
      // What to raise on the call. Plain sentences written by rules, so each can be checked.
      const points: Point[] = [];
      const add = (kind: PointKind, text: string) => points.push({ kind, text });
      if (s.open) add("followup", `${s.open} ${s.open === 1 ? "person" : "people"} with Strep A in the last six weeks ${s.open === 1 ? "has" : "have"} no follow-up recorded.`);
      if (s.visitors) add("visitor", `${s.visitors} of those ${s.visitors === 1 ? "is" : "are"} visiting from another community, so this clinic may not know them.`);
      if (untreated > 0) add("untreated", `${untreated} ${untreated === 1 ? "person" : "people"} with Strep A had no treatment recorded from September to November.`);
      if (s.late) add("late", `${s.late} injections due in the last four weeks have not been given.`);
      if (s.due) add("due", `${s.due} more injections are due in the next two weeks.`);
      for (const q of quiet) add("quiet", `Testing went quiet in ${monthName(q.month)}: ${q.value} ${q.value === 1 ? "test" : "tests"}, when this clinic usually does about ${q.expected}.`);
      for (const q of shaky)
        add(
          q.rule === "failed" ? "machine" : "training",
          q.rule === "failed"
            ? `${q.value} of ${q.of} rapid tests failed first go in ${q.period}. Ask if the machine or cartridges need a check.`
            : `${q.value} of ${q.of} samples were not collected to protocol in ${q.period}. Ask if new staff need training.`,
        );
      if (!points.length) add("thanks", "Nothing outstanding. A good time for a thank-you call.");
      return {
        id: s.id, name: s.name, clinic: s.clinic, region: r.id, regionLabel: r.label, lat: s.lat, lon: s.lon,
        open: s.open, visitors: s.visitors, late: s.late, due: s.due,
        onTime: share(s.onTime, s.sched), onTimeBefore: share(s.onTimePrev, s.schedPrev),
        quiet, shaky, latest: scope.latest, points,
      };
    }),
  )
  .sort((a, b) => a.name.localeCompare(b.name));

export const regions = x.run.regions.map((r) => ({ id: r.id, label: r.label }));

// ---- Calls and contacts. Kept on this phone; calls also go to the offline outbox so they sync later. ----
export interface Call { id: string; clinic: string; at: string; outcome: string; note: string; next: string | null }
export interface Contact { name: string; phone: string }
const CALLS = "pumpup.calls";
const CONTACTS = "pumpup.contacts";
const read = <T,>(k: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "") as T;
  } catch {
    return fallback;
  }
};

export const getCalls = () => read<Call[]>(CALLS, []);
// The dataset has no contacts, so each clinic gets a made-up one. The numbers are in a range kept for fiction.
const FIRST = ["Alex", "Sam", "Jordan", "Casey", "Riley", "Morgan", "Taylor", "Jamie", "Robin", "Drew"];
const LAST = ["Carter", "Nguyen", "Walker", "Reid", "Hughes", "Bennett", "Foster", "Marsh", "Ellis", "Doyle", "Parker"];
function madeUp(id: string): Contact {
  const n = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
  // Area code follows the state: 02 for NSW, 07 for Queensland, 08 for WA, SA and the NT.
  const where = clinics.find((c) => c.id === id)?.regionLabel ?? "";
  const area = /^(NSW|Sydney)/.test(where) ? "02" : /^(QLD|Brisbane)/.test(where) ? "07" : "08";
  return { name: `${FIRST[n % FIRST.length]} ${LAST[n % LAST.length]}`, phone: `(${area}) 5550 ${String(n % 10000).padStart(4, "0")}` };
}
export const getContact = (id: string) => read<Record<string, Contact>>(CONTACTS, {})[id] ?? madeUp(id);
export function setContact(id: string, c: Contact) {
  localStorage.setItem(CONTACTS, JSON.stringify({ ...read<Record<string, Contact>>(CONTACTS, {}), [id]: c }));
}
export async function addCall(clinic: Clinic, outcome: string, note: string, nextInDays: number | null): Promise<Call[]> {
  const now = new Date();
  const next = nextInDays == null ? null : new Date(now.getTime() + nextInDays * 86400000).toISOString().slice(0, 10);
  const call: Call = { id: crypto.randomUUID(), clinic: clinic.id, at: now.toISOString(), outcome, note, next };
  const all = [call, ...getCalls()];
  localStorage.setItem(CALLS, JSON.stringify(all));
  await saveEntry({ title: `Call: ${clinic.clinic}`, category: "call", amount: null, note: [outcome, note, next ? `Call back ${next}` : ""].filter(Boolean).join(". ") });
  return all;
}

export type Status = { kind: "todo" | "back" | "waiting" | "done"; label: string; last?: Call };
const day = (d: string) => new Date(d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
/** Where a clinic sits in the coordinator's list, from the call log alone. */
export function statusOf(id: string, calls: Call[]): Status {
  const last = calls.find((c) => c.clinic === id);
  if (!last) return { kind: "todo", label: "To call" };
  const today = new Date().toISOString().slice(0, 10);
  if (last.next && last.next <= today) return { kind: "back", label: "Call back today", last };
  if (last.next) return { kind: "waiting", label: `Call back ${day(last.next)}`, last };
  return { kind: "done", label: `Called ${day(last.at)}`, last };
}

/** How many calls make a day's goal. */
export const GOAL = 5;
const ORDER = { back: 0, todo: 1, waiting: 2, done: 3 } as const;
/**
 * Today's plan: clinics already called today, then the queue (call-backs due first, then A to Z).
 * The queue is never ordered by a clinic's numbers.
 */
export function plan(calls: Call[], region = "") {
  const today = new Date().toISOString().slice(0, 10);
  const pool = clinics.filter((c) => !region || c.region === region);
  const doneIds = new Set(calls.filter((c) => c.at.slice(0, 10) === today).map((c) => c.clinic));
  const done = pool.filter((c) => doneIds.has(c.id));
  const queue = pool
    .filter((c) => !doneIds.has(c.id))
    .map((c) => ({ c, s: statusOf(c.id, calls) }))
    .filter((r) => r.s.kind === "todo" || r.s.kind === "back")
    .sort((a, b) => ORDER[a.s.kind] - ORDER[b.s.kind] || a.c.name.localeCompare(b.c.name))
    .map((r) => r.c);
  return { done, queue, next: queue[0] ?? null };
}
