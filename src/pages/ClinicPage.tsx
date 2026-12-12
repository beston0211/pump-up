import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { insights, MIN_N, monthName, pct, readout, span, type Scope } from "../lib/insights";

const NAME_KEY = "pip.userName";
const APPROVALS_KEY = "pumpup.approvals";
const quarterOf = (m: string) => `${m.slice(0, 4)} Q${Math.floor((+m.slice(5, 7) - 1) / 3) + 1}`;
const shortMonth = (m: string) => monthName(m).replace(" 20", " '");

/** Bronze: one page a clinic manager can read in 30 seconds. */
export default function ClinicPage() {
  const [params, setParams] = useSearchParams();
  const s: Scope = insights.scopes.find((x) => x.id === params.get("place")) ?? insights.scopes[0];
  const regions = insights.scopes.filter((x) => x.kind === "region");
  const regionId = s.kind === "community" ? s.region! : s.kind === "region" ? s.id : "";
  const communities = insights.scopes.filter((x) => x.kind === "community" && (!regionId || x.region === regionId));

  const now = s.latest;
  const then = s.yearAgo;
  const { lines, caveat } = readout(s);
  const when = span(insights.latestMonths);

  // A person says yes before the read-out goes anywhere.
  const approvalKey = `${s.id}:${insights.latestMonths.at(-1)}`;
  const [approvals, setApprovals] = useState<Record<string, { by: string; at: string }>>(() => JSON.parse(localStorage.getItem(APPROVALS_KEY) ?? "{}"));
  const approved = approvals[approvalKey];
  const [copied, setCopied] = useState(false);
  function approve() {
    const next = { ...approvals, [approvalKey]: { by: localStorage.getItem(NAME_KEY) || "Clinic manager", at: new Date().toISOString() } };
    localStorage.setItem(APPROVALS_KEY, JSON.stringify(next));
    setApprovals(next);
  }
  async function copy() {
    const text = `${s.label}, ${when}\n\n${lines.join("\n")}\n\n${caveat}\n\nChecked by ${approved.by}.`;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // Small places get quarters, so each bar has enough tests behind it to be worth drawing.
  const monthly = s.months.filter((m) => m.tests > 0);
  const useQuarters = monthly.length === 0 || monthly.reduce((a, m) => a + m.tests, 0) / monthly.length < MIN_N;
  const periods = (useQuarters ? s.quarters : s.months).map((p) => ({
    label: useQuarters ? p.period.replace("20", "'") : shortMonth(p.period),
    found: p.positive,
    notFound: p.valid - p.positive,
    rate: p.valid >= MIN_N ? pct(p.positive, p.valid) : null,
    hours: p.tests >= 3 ? p.hours : null,
    sameDay: p.sameDay,
    later: p.positive - p.sameDay,
  }));
  const showRate = periods.filter((p) => p.rate != null).length >= 3;
  const quiet = (insights as unknown as { silver: { quiet: { id: string; month: string; value: number; expected: number }[] } }).silver.quiet.filter((q) => q.id === s.id);

  // Read it out loud: useful in a busy clinic, and it works offline (the phone's own voice).
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
  function listen() {
    if (speaking) {
      window.speechSynthesis.cancel();
      return setSpeaking(false);
    }
    const u = new SpeechSynthesisUtterance(`${s.label}. ${lines.join(" ")}`);
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }

  const poctLabel = s.poctStart ? (useQuarters ? quarterOf(s.poctStart).replace("20", "'") : shortMonth(s.poctStart.slice(0, 7))) : null;

  const axis = { stroke: "#25303d", fontSize: 11, tickLine: false, axisLine: false, fontWeight: 600 };
  const tip = <Tooltip cursor={{ fill: "rgba(16,16,16,0.06)" }} contentStyle={{ border: "1px solid #e4e4e0", borderRadius: 10, fontSize: 13, fontWeight: 600 }} />;
  const poctLine = poctLabel && <ReferenceLine x={poctLabel} stroke="#25303d" strokeDasharray="4 3" label={{ value: "Rapid test starts", position: "insideTopLeft", fontSize: 10, fontWeight: 800, fill: "#25303d" }} />;

  const big = (n: number, d: number) => (d >= MIN_N ? `${pct(n, d)}%` : `${n} of ${d}`);

  return (
    <Screen tone="paper" left={<Link to="/">← Calls</Link>} right="Synthetic data">
      <div className="flood flood-scroll">
        <h1 className="mega mega-q">{s.label}</h1>

        <div className="pickers">
          <select aria-label="Region" value={regionId} onChange={(e) => setParams(e.target.value ? { place: e.target.value } : {})}>
            <option value="">All regions</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <select aria-label="Community" value={s.kind === "community" ? s.id : ""} onChange={(e) => setParams(e.target.value ? { place: e.target.value } : regionId ? { place: regionId } : {})}>
            <option value="">{regionId ? "Whole region" : "Pick a community"}</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <section className="readout" key={s.id}>
          <div className="readout-pip">
            <Mascot mood={speaking ? "cheer" : now.valid >= MIN_N ? "happy" : "thinking"} size={92} />
          </div>
          <p className="label">The read-out · {when}</p>
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          {canSpeak && (
            <button className="listen" onClick={listen}>
              {speaking ? "■ Stop" : "▶ Listen"}
            </button>
          )}
          <p className="caveat">{caveat}</p>
          {approved && (
            <p className="label">
              ✓ Checked by {approved.by}, {new Date(approved.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
            </p>
          )}
        </section>

        {quiet.map((q) => (
          <Link key={q.month} to="/worked" className="notice">
            <b>Worth a call.</b> Testing went quiet in {monthName(q.month)}: {q.value} {q.value === 1 ? "test" : "tests"}, when this place usually does about {q.expected}.
          </Link>
        ))}

        <div className="tiles">
          <div className="tile">
            <b>{now.tests}</b>
            <span>Tests</span>
            <small>
              {now.poct} rapid, {now.tests - now.poct} lab
            </small>
          </div>
          <div className="tile">
            <b>{now.valid ? big(now.positive, now.valid) : "–"}</b>
            <span>Found Strep A</span>
            <small>
              {now.positive} of {now.valid} tests
            </small>
          </div>
          <div className="tile">
            <b>{now.hours == null ? "–" : now.hours < 24 ? `${now.hours}h` : `${Math.round(now.hours / 24)}d`}</b>
            <span>To get a result</span>
            <small>{then.hours == null ? "no tests a year earlier" : `${then.hours < 24 ? `${then.hours}h` : `${Math.round(then.hours / 24)}d`} a year earlier`}</small>
          </div>
          <div className="tile">
            <b>{now.positive ? big(now.sameDay, now.positive) : "–"}</b>
            <span>Treated same day</span>
            <small>
              {now.sameDay} of {now.positive} with Strep A
            </small>
          </div>
        </div>
        {s.poctStart && <p className="label">Rapid testing started here in {monthName(s.poctStart.slice(0, 7))}</p>}

        <section className="card">
          <h3>Tests, and how many found Strep A</h3>
          <p className="key">
            <span>
              <i style={{ background: "#ff5a5f" }} /> Found Strep A
            </span>
            <span>
              <i style={{ background: "#25303d" }} /> Did not
            </span>
            {showRate && (
              <span>
                <i className="dash" /> % found (right)
              </span>
            )}
          </p>
          <p className="small">Counts per {useQuarters ? "quarter" : "month"}.{showRate ? "" : " Too few tests here to draw a percentage line."}</p>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer>
              <ComposedChart data={periods} margin={{ top: 14, right: showRate ? 0 : 4, bottom: 0, left: -22 }}>
                <CartesianGrid vertical={false} stroke="rgba(16,16,16,0.12)" />
                <XAxis dataKey="label" {...axis} minTickGap={18} />
                <YAxis {...axis} allowDecimals={false} />
                {showRate && <YAxis yAxisId="r" orientation="right" domain={[0, 100]} unit="%" {...axis} width={46} />}
                {tip}
                <Bar dataKey="found" name="Found Strep A" stackId="a" fill="#ff5a5f" />
                <Bar dataKey="notFound" name="Did not" stackId="a" fill="#25303d" />
                {showRate && <Line yAxisId="r" dataKey="rate" name="% found" unit="%" stroke="#ffffff" strokeWidth={5} dot={false} connectNulls />}
                {showRate && <Line yAxisId="r" dataKey="rate" name="% found" unit="%" stroke="#25303d" strokeWidth={2} strokeDasharray="5 3" dot={false} connectNulls legendType="none" tooltipType="none" />}
                {poctLine}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3>Hours to get a result</h3>
          <p className="key">The middle result each {useQuarters ? "quarter" : "month"}: half were faster, half slower</p>
          <div style={{ width: "100%", height: 190 }}>
            <ResponsiveContainer>
              <ComposedChart data={periods} margin={{ top: 14, right: 8, bottom: 0, left: -22 }}>
                <CartesianGrid vertical={false} stroke="rgba(16,16,16,0.12)" />
                <XAxis dataKey="label" {...axis} minTickGap={18} />
                <YAxis {...axis} />
                {tip}
                <Line type="stepAfter" dataKey="hours" name="Hours" stroke="#25303d" strokeWidth={3} dot={false} connectNulls />
                {poctLine}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3>People with Strep A: treated when?</h3>
          <p className="key">
            <span>
              <i style={{ background: "#2a75f3" }} /> Same day
            </span>
            <span>
              <i style={{ background: "#25303d" }} /> Later, or none recorded
            </span>
          </p>
          <div style={{ width: "100%", height: 190 }}>
            <ResponsiveContainer>
              <ComposedChart data={periods} margin={{ top: 14, right: 4, bottom: 0, left: -22 }}>
                <CartesianGrid vertical={false} stroke="rgba(16,16,16,0.12)" />
                <XAxis dataKey="label" {...axis} minTickGap={18} />
                <YAxis {...axis} allowDecimals={false} />
                {tip}
                <Bar dataKey="sameDay" name="Same day" stackId="a" fill="#2a75f3" />
                <Bar dataKey="later" name="Later or not recorded" stackId="a" fill="#25303d" />
                {poctLine}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <p className="muted small">
          {insights.source} Numbers come from scripts/build-insights.mjs in our repo. Places are only ever compared with their own past, never with each other.
        </p>
      </div>

      {approved ? (
        <button className="cta" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy to share"} <span>→</span>
        </button>
      ) : (
        <button className="cta" onClick={approve}>
          I've checked this <span>✓</span>
        </button>
      )}
    </Screen>
  );
}
