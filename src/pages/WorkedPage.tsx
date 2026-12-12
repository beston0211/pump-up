import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Screen from "../components/Screen";
import { insights, MIN_N, monthName, pct } from "../lib/insights";

interface Arm {
  tests: number;
  positive: number;
  hours: number | null;
  sameDay: number;
  later: number;
  untreated: number;
  days: number | null;
}
interface Silver {
  overlap: string[];
  all: { rapid: Arm; notYet: Arm };
  fair: { rapid: Arm; notYet: Arm };
  byArm: { month: string; rapid: Arm; notYet: Arm }[];
  beforeAfter: (Arm & { rel: number })[];
  ownPast: { places: number; before: Arm; after: Arm };
  arf: { linked: number; rapid: number; notYet: number; byTiming: { timing: string; positives: number; arf: number }[] };
  agree: { both: number; bothFound: number; bothClear: number; rapidOnly: number; labOnly: number };
  quiet: { community: string; id: string; month: string; value: number; expected: number }[];
  shaky: { community: string; id: string; period: string; rule: "failed" | "deviation"; value: number; of: number }[];
  partialMonth: string;
}
const silver = (insights as unknown as { silver: Silver }).silver;

const wait = (h: number | null) => (h == null ? "–" : h < 24 ? `${h} hours` : `${(h / 24).toFixed(1)} days`);
const TIMING: Record<string, string> = { sameDay: "Treated the same day", later: "Treated later", untreated: "No treatment recorded" };

/** Silver: did rapid testing make a difference, and which numbers should we not trust? */
export default function WorkedPage() {
  const { rapid, notYet } = silver.fair;
  const n = silver.overlap.length;
  const chart = silver.byArm.map((m) => ({
    label: monthName(m.month).replace(" 20", " '"),
    rapid: m.rapid.positive >= MIN_N ? pct(m.rapid.sameDay, m.rapid.positive) : null,
    notYet: m.notYet.positive >= MIN_N ? pct(m.notYet.sameDay, m.notYet.positive) : null,
  }));
  const agreed = silver.agree.bothFound + silver.agree.bothClear;
  const axis = { stroke: "#101010", fontSize: 11, tickLine: false, axisLine: false, fontWeight: 600 };

  return (
    <Screen tone="green" left={<Link to="/">← Home</Link>} right="Synthetic data">
      <div className="flood flood-scroll">
        <h1 className="mega mega-q">Did rapid testing work?</h1>

        <section className="readout">
          <p className="label">The short answer</p>
          <p>
            Yes for speed. A result took {wait(rapid.hours)} where rapid testing was running, and {wait(notYet.hours)} where it was not yet.
          </p>
          <p>
            Yes for treatment. {pct(rapid.sameDay, rapid.positive)}% of people with Strep A were treated the same day with rapid testing ({rapid.sameDay.toLocaleString()} of{" "}
            {rapid.positive.toLocaleString()}), against {pct(notYet.sameDay, notYet.positive)}% without ({notYet.sameDay.toLocaleString()} of {notYet.positive.toLocaleString()}).
          </p>
          <p>
            It holds in the same places too. In the {silver.ownPast.places} communities that started, same-day treatment went from {pct(silver.ownPast.before.sameDay, silver.ownPast.before.positive)}% in
            the six months before to {pct(silver.ownPast.after.sameDay, silver.ownPast.after.positive)}% in the six months after.
          </p>
          <p>
            Fewer were left untreated: {pct(rapid.untreated, rapid.positive)}% against {pct(notYet.untreated, notYet.positive)}%.
          </p>
          <p>Not shown for rheumatic fever. Only {silver.arf.linked} cases link back to a test. That is too few to compare.</p>
          <p className="caveat">
            How we kept it fair: communities started rapid testing at different times, so we compared places that had it with places still waiting, in the same {n} months (
            {monthName(silver.overlap[0])} to {monthName(silver.overlap[n - 1])}). Same months means the same season. What else could explain it: places that started first may differ
            from places still waiting. This is made-up data, so it shows the method, not a real result.
          </p>
        </section>

        <section className="card">
          <h3>Same months, side by side</h3>
          <table className="cmp">
            <thead>
              <tr>
                <th />
                <th>Rapid testing running</th>
                <th>Not yet</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Wait for a result</td>
                <td>
                  <b>{wait(rapid.hours)}</b>
                </td>
                <td>
                  <b>{wait(notYet.hours)}</b>
                </td>
              </tr>
              <tr>
                <td>Treated same day</td>
                <td>
                  <b>{pct(rapid.sameDay, rapid.positive)}%</b>
                </td>
                <td>
                  <b>{pct(notYet.sameDay, notYet.positive)}%</b>
                </td>
              </tr>
              <tr>
                <td>No treatment recorded</td>
                <td>
                  <b>{pct(rapid.untreated, rapid.positive)}%</b>
                </td>
                <td>
                  <b>{pct(notYet.untreated, notYet.positive)}%</b>
                </td>
              </tr>
              <tr>
                <td>People with Strep A</td>
                <td>{rapid.positive.toLocaleString()}</td>
                <td>{notYet.positive.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h3>Treated the same day, month by month</h3>
          <p className="key">
            <span>
              <i style={{ background: "#101010" }} /> Rapid testing running
            </span>
            <span>
              <i style={{ background: "#ff5a3c" }} /> Not yet
            </span>
          </p>
          <p className="small">% of people with Strep A. Months with under {MIN_N} people in a group are left blank.</p>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <LineChart data={chart} margin={{ top: 10, right: 8, bottom: 0, left: -22 }}>
                <CartesianGrid vertical={false} stroke="rgba(16,16,16,0.12)" />
                <XAxis dataKey="label" {...axis} minTickGap={18} />
                <YAxis {...axis} domain={[0, 100]} unit="%" />
                <Tooltip contentStyle={{ border: "3px solid #101010", borderRadius: 0, fontSize: 13, fontWeight: 600 }} />
                <Line dataKey="rapid" name="Rapid testing running" stroke="#101010" strokeWidth={3} dot={false} />
                <Line dataKey="notYet" name="Not yet" stroke="#ff5a3c" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3>Before and after, in the same places</h3>
          <p className="small">
            % treated the same day, counted in months from each community's own start. This compares each place with its own past, so differences between places drop out.
          </p>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer>
              <BarChart data={silver.beforeAfter.map((x) => ({ label: x.rel > 0 ? `+${x.rel}` : `${x.rel}`, rel: x.rel, value: x.positive >= MIN_N ? pct(x.sameDay, x.positive) : null }))} margin={{ top: 16, right: 4, bottom: 0, left: -22 }}>
                <CartesianGrid vertical={false} stroke="rgba(16,16,16,0.12)" />
                <XAxis dataKey="label" {...axis} interval={0} tick={{ fontSize: 10, fontWeight: 600 }} />
                <YAxis {...axis} domain={[0, 100]} unit="%" />
                <Tooltip cursor={{ fill: "rgba(16,16,16,0.06)" }} contentStyle={{ border: "3px solid #101010", borderRadius: 0, fontSize: 13, fontWeight: 600 }} formatter={(v) => [`${v}%`, "Treated same day"]} labelFormatter={(l) => `${l} months from start`} />
                <ReferenceLine x="+1" stroke="#101010" strokeDasharray="4 3" label={{ value: "Rapid testing starts", position: "insideTopLeft", fontSize: 10, fontWeight: 800, fill: "#101010" }} />
                <Bar dataKey="value">
                  {silver.beforeAfter.map((x) => (
                    <Cell key={x.rel} fill={x.rel > 0 ? "#101010" : "#ff5a3c"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3>Rheumatic fever after Strep A</h3>
          <p className="key">Cases in the register 2 to 6 weeks after a positive test, by what happened next</p>
          <div className="rows rows-thin">
            {silver.arf.byTiming.map((t) => (
              <div key={t.timing} className="flag">
                <span>{TIMING[t.timing]}</span>
                <b>
                  {t.arf} of {t.positives.toLocaleString()}
                </b>
              </div>
            ))}
          </div>
          <p className="small">
            Small numbers, so we make no claim. It does point the way the clinical guideline does: the people with no treatment recorded are the ones to worry about, and rapid testing left
            fewer of them.
          </p>
        </section>

        <section className="card">
          <h3>Can we trust the rapid test?</h3>
          <p>
            <b className="bigline">
              {agreed.toLocaleString()} of {silver.agree.both.toLocaleString()}
            </b>{" "}
            samples sent to both got the same answer from the rapid test and the lab ({pct(agreed, silver.agree.both)}%).
          </p>
          <p className="small">
            The rapid test found Strep A and the lab did not: {silver.agree.rapidOnly}. The lab found it and the rapid test did not: {silver.agree.labOnly}.
          </p>
        </section>

        <p className="label">Worth a phone call · testing went quiet</p>
        <div className="rows">
          {silver.quiet.map((q) => (
            <Link key={q.id + q.month} to={`/clinic?place=${q.id}`} className="flag flag-link">
              <span>
                {q.community}
                <small>{monthName(q.month)}</small>
              </span>
              <b>
                {q.value} {q.value === 1 ? "test" : "tests"}, usually {q.expected}
              </b>
            </Link>
          ))}
        </div>
        <p className="small">
          The rule: a month in the last year with less than a third of that place's own usual testing (the middle value of its six months before). {monthName(silver.partialMonth)} is only part
          of a month, so it is never flagged.
        </p>

        <p className="label">Check before you trust · this quarter's numbers</p>
        <div className="rows">
          {silver.shaky.map((q) => (
            <Link key={q.id + q.period + q.rule} to={`/clinic?place=${q.id}`} className="flag flag-link">
              <span>
                {q.community}
                <small>{q.period}</small>
              </span>
              <b>
                {q.value} of {q.of} {q.rule === "failed" ? "rapid tests failed first go" : "samples off protocol"}
              </b>
            </Link>
          ))}
        </div>
        <p className="small">
          The rule: a quarter in the last year where 15% or more of rapid tests gave no answer first time, or 15% or more of samples were not collected to protocol, with at least 10 tests.
        </p>
        <p className="small">Both lists are A to Z. A flag is a reason to pick up the phone. It is not a score, and places are never ranked against each other.</p>
      </div>
      <Link to="/clinic" className="cta">
        Clinic read-out <span>→</span>
      </Link>
    </Screen>
  );
}
