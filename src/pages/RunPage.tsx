import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Screen from "../components/Screen";
import pipArt from "../assets/mascot/happy.webp";
import { insights, pct } from "../lib/insights";
import { parseHl7 } from "../lib/hl7";
import { saveEntry, useOnline, usePending } from "../lib/outbox";

interface Stop {
  id: string;
  name: string;
  clinic: string;
  lat: number;
  lon: number;
  due: number;
  late: number;
  sched: number;
  onTime: number;
  schedPrev: number;
  onTimePrev: number;
  open: number;
  visitors: number;
  kmFromLast: number;
  message: string | null;
}
interface Run {
  today: string;
  regions: { id: string; label: string; stops: Stop[] }[];
}
const run = (insights as unknown as { run: Run }).run;
const DONE_KEY = `pumpup.run.${run.today}`;
const nice = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

/**
 * Gold: the outreach team's day as a delivery run. One poster per stop, a spoken briefing,
 * stops marked done with no signal, and live machine results that add a job to the right stop.
 */
export default function RunPage() {
  const [params, setParams] = useSearchParams();
  const region = run.regions.find((r) => r.id === params.get("region")) ?? run.regions[0];
  const online = useOnline();
  const waiting = usePending().filter((e) => e.category === "stop").length;

  const [done, setDone] = useState<string[]>(() => JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]"));
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [live, setLive] = useState<{ stop: string; clinic: string; time: string; sample: string } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const cards = useRef<Record<string, HTMLElement | null>>({});

  const stops = region.stops;
  const total = useMemo(
    () => ({
      km: stops.reduce((a, s) => a + s.kmFromLast, 0),
      due: stops.reduce((a, s) => a + s.due, 0),
      late: stops.reduce((a, s) => a + s.late, 0),
      open: stops.reduce((a, s) => a + s.open + (extra[s.id] ?? 0), 0),
      visitors: stops.reduce((a, s) => a + s.visitors, 0),
    }),
    [stops, extra],
  );

  const briefing = [
    `${stops.length} stops, about ${total.km} kilometres.`,
    `${total.due} injections are due in the next two weeks, and ${total.late} are running late.`,
    `${total.open} follow-ups are still open.`,
    total.visitors ? `${total.visitors} of those jobs followed people who are staying away from home.` : "",
    `First stop: ${stops[0].name}.`,
  ].filter(Boolean);

  function listen() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const u = new SpeechSynthesisUtterance(`Today's run. ${briefing.join(" ")}`);
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }

  async function markDone(s: Stop) {
    const next = done.includes(s.id) ? done.filter((d) => d !== s.id) : [...done, s.id];
    setDone(next);
    localStorage.setItem(DONE_KEY, JSON.stringify(next));
    // Saved on the phone first, sent when there is signal (the same offline outbox as the rest of the app).
    if (!done.includes(s.id)) await saveEntry({ title: `Stop done: ${s.name}`, category: "stop", amount: s.due + s.open, note: `${region.label}, run of ${run.today}` });
  }

  // A real analyser message from the dataset, read in the browser, lands as a job on the right stop.
  function replay() {
    const target = stops.find((s) => s.message && !done.includes(s.id)) ?? stops.find((s) => s.message);
    if (!target?.message) return;
    const m = parseHl7(target.message);
    if (m.result !== "Detected") return;
    setExtra((x) => ({ ...x, [target.id]: (x[target.id] ?? 0) + 1 }));
    setLive({ stop: target.name, clinic: target.clinic, sample: m.sample, time: new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) });
    cards.current[target.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => setLive(null), 5200);
  }

  // Map: place the stops by their coordinates and draw the drive between them.
  const W = 340, H = 190, PAD = 34;
  const lats = stops.map((s) => s.lat), lons = stops.map((s) => s.lon);
  const span = (a: number[]) => Math.max(Math.max(...a) - Math.min(...a), 0.0001);
  const pt = (s: Stop) => ({
    x: PAD + ((s.lon - Math.min(...lons)) / span(lons)) * (W - PAD * 2),
    y: PAD + ((Math.max(...lats) - s.lat) / span(lats)) * (H - PAD * 2),
  });
  const pts = stops.map(pt);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  return (
    <Screen tone={live ? "tomato" : "yellow"} left={<Link to="/">← Home</Link>} right={online ? "● Online" : "○ No signal"}>
      <div className="flood flood-scroll">
        <h1 className="mega">Today's run.</h1>
        <p className="sub" style={{ maxWidth: "none", marginTop: 0 }}>
          {nice(run.today)}. The last day in the data.
        </p>

        <div className="pickers" style={{ gridTemplateColumns: "1fr" }}>
          <select aria-label="Region" value={region.id} onChange={(e) => setParams({ region: e.target.value })}>
            {run.regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} · {r.stops.length} stops
              </option>
            ))}
          </select>
        </div>

        <section className="card map" key={region.id}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Route through ${stops.map((s) => s.name).join(", ")}`}>
            <path d={path} className="road" pathLength={1} />
            {pts.map((p, i) => (
              <g key={stops[i].id}>
                <circle cx={p.x} cy={p.y} r="13" className={done.includes(stops[i].id) ? "pin pin-done" : "pin"} />
                <text x={p.x} y={p.y + 4.5} textAnchor="middle" className="pin-n">
                  {done.includes(stops[i].id) ? "✓" : i + 1}
                </text>
                <text x={p.x} y={p.y + (i % 2 ? 29 : -19)} textAnchor="middle" className="pin-name">
                  {stops[i].name}
                </text>
              </g>
            ))}
            <image href={pipArt} width="46" height="46" x="-23" y="-40">
              <animateMotion dur={`${3 + stops.length * 1.6}s`} repeatCount="indefinite" path={path} keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" />
            </image>
          </svg>
        </section>

        <section className="readout">
          <p className="label">The briefing</p>
          {briefing.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <button className="listen" onClick={listen}>
            {speaking ? "■ Stop" : "▶ Listen while you drive"}
          </button>
          <p className="caveat">
            Counts per clinic only. No names, and no ordering of people. Each clinic decides who to see first.
            {waiting > 0 ? ` ${waiting} finished ${waiting === 1 ? "stop is" : "stops are"} saved on this phone, waiting for signal.` : ""}
          </p>
        </section>

        {stops.map((s, i) => {
          const isDone = done.includes(s.id);
          const add = extra[s.id] ?? 0;
          const now = pct(s.onTime, s.sched), before = pct(s.onTimePrev, s.schedPrev);
          return (
            <section key={s.id} ref={(el) => void (cards.current[s.id] = el)} className={`stop${isDone ? " stop-done" : ""}`}>
              <div className="stop-head">
                <b>{isDone ? "✓" : i + 1}</b>
                <div>
                  <h3>{s.name}</h3>
                  <span>
                    {s.clinic}
                    {s.kmFromLast ? ` · ${s.kmFromLast} km on` : " · start here"}
                  </span>
                </div>
              </div>
              <div className="stop-nums">
                <div>
                  <b>{s.due}</b>
                  <span>Injections due</span>
                </div>
                <div>
                  <b>{s.late}</b>
                  <span>Running late</span>
                </div>
                <div className={add ? "bump" : ""}>
                  <b>{s.open + add}</b>
                  <span>Follow-ups open{add ? ` · ${add} new` : ""}</span>
                </div>
              </div>
              {s.visitors > 0 && <p className="stop-note">{s.visitors} {s.visitors === 1 ? "job is" : "jobs are"} here because the person is staying here, away from home.</p>}
              <p className="stop-note">
                Did we show up? {now}% of injections here were given on time in the last year. The year before it was {before}%. The national aim is 80%.
              </p>
              <button className="blockbtn" onClick={() => void markDone(s)}>
                {isDone ? "Done. Tap to undo" : "Done here"} <span>{isDone ? "✓" : "→"}</span>
              </button>
            </section>
          );
        })}

        <p className="muted small">
          Injections due means scheduled in the next 14 days. Running late means due in the last 28 days and not given. Follow-ups open means Strep A found in the last six weeks with no
          follow-up recorded. Distances are straight lines between clinics. {insights.source}
        </p>
      </div>

      {live && (
        <div className="livebar" role="status">
          <span className="label">Live from the machine · {live.time}</span>
          <b>Strep A found.</b>
          <span>
            {live.clinic}. Sample {live.sample}. One follow-up added to stop: {live.stop}.
          </span>
        </div>
      )}
      <button className="cta" onClick={replay}>
        A result comes in <span>▶</span>
      </button>
    </Screen>
  );
}
