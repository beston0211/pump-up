import raw from "../data/insights.json";

/** Numbers for one place over one period. Built by scripts/build-insights.mjs from data/*.csv. */
export interface Summary {
  tests: number;
  valid: number;
  positive: number;
  poct: number;
  hours: number | null;
  hoursRapid?: number | null;
  hoursLab?: number | null;
  sameDay: number;
  treated: number;
  days: number | null;
  firstRunFailed: number;
  deviations: number;
}
export interface Scope {
  id: string;
  label: string;
  kind: "all" | "region" | "community";
  region?: string;
  clinic?: string;
  poctStart?: string | null;
  total: Summary;
  latest: Summary;
  yearAgo: Summary;
  months: (Summary & { period: string })[];
  quarters: (Summary & { period: string })[];
}

export const insights = raw as unknown as { latestMonths: string[]; yearAgoMonths: string[]; source: string; scopes: Scope[] };

/** Below this many tests a percentage jumps around too much to read. We show the counts instead. */
export const MIN_N = 20;

export const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (m: string) => `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const span = (ms: string[]) => `${MONTHS[+ms[0].slice(5, 7) - 1]} to ${monthName(ms[ms.length - 1])}`;

/**
 * The plain-English read-out. Written by rules, not by an AI model, so every sentence can be checked
 * against the numbers beside it. A person approves it before it is shared.
 */
export function readout(s: Scope): { lines: string[]; caveat: string } {
  const now = s.latest;
  const then = s.yearAgo;
  const when = span(insights.latestMonths);
  const lines: string[] = [];

  if (now.tests === 0) {
    lines.push(`No tests were recorded here from ${when}.`);
    if (then.tests > 0) lines.push(`A year earlier there were ${then.tests}. It is worth asking why testing stopped.`);
    return { lines, caveat: "No tests does not mean no Strep A. It means nobody was tested, or the records did not arrive." };
  }

  // 1. How much testing, and what it found.
  if (now.valid >= MIN_N) {
    let line = `From ${when}, ${now.tests} tests were done and ${pct(now.positive, now.valid)}% found Strep A (${now.positive} of ${now.valid}).`;
    if (then.valid >= MIN_N) {
      const diff = pct(now.positive, now.valid) - pct(then.positive, then.valid);
      line += Math.abs(diff) < 5 ? ` That is about the same as a year earlier (${pct(then.positive, then.valid)}%).` : ` A year earlier it was ${pct(then.positive, then.valid)}% (${then.positive} of ${then.valid}).`;
    }
    lines.push(line);
  } else {
    lines.push(`From ${when}, ${now.tests} tests were done and ${now.positive} found Strep A. That is too few tests to read as a percentage.`);
  }

  // 2. How fast the answer came back.
  if (now.hours != null) {
    const fast = now.hours < 24 ? `${now.hours} hours` : `${Math.round(now.hours / 24)} days`;
    let line = `A result usually took ${fast}.`;
    if (then.hours != null && then.tests >= 5 && Math.abs(then.hours - now.hours) >= 1) {
      line += ` A year earlier it took ${then.hours < 24 ? `${then.hours} hours` : `${Math.round(then.hours / 24)} days`}.`;
    }
    const span = (h: number) => (h < 24 ? `${h} hours` : `${(h / 24).toFixed(1)} days`);
    if (now.hoursRapid != null && now.hoursLab != null) line = `A rapid test result usually took ${span(now.hoursRapid)} (${now.poct} tests). A lab result usually took ${span(now.hoursLab)} (${now.tests - now.poct} tests).`;
    lines.push(line);
  }

  // 3. What happened next.
  if (now.positive > 0) {
    let line =
      now.positive >= MIN_N
        ? `${pct(now.sameDay, now.positive)}% of people with Strep A were treated the same day (${now.sameDay} of ${now.positive}).`
        : `${now.sameDay} of the ${now.positive} people with Strep A were treated the same day.`;
    if (now.days != null && now.days >= 1) line += ` The usual wait for treatment was ${now.days} ${now.days === 1 ? "day" : "days"}.`;
    const missed = now.positive - now.treated;
    if (missed > 0) line += ` ${missed} had no treatment recorded.`;
    lines.push(line);
  }

  return {
    lines,
    caveat:
      "What this can't tell you: the share of tests that find Strep A depends on who gets tested. It can rise because more unwell children were tested, not because there is more Strep A.",
  };
}
