import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Globe, { type GlobePoint } from "../components/Globe";
import Icon from "../components/Icon";
import Mascot, { type Mood } from "../components/Mascot";
import { brand } from "../brand";
import { clinics, getCalls, GOAL, plan, regions, statusOf, TODAY, type Clinic, type Status } from "../lib/clinics";
import { useOnline, usePending } from "../lib/outbox";

const ORDER = { back: 0, todo: 1, waiting: 2, done: 3 } as const;

/** One of today's calls: a number, a name, and whether it is done or next. */
function Step({ c, n, state, onHover }: { c: Clinic; n: number; state: "done" | "next" | "later"; onHover: (id: string) => void }) {
  return (
    <Link to={`/c/${c.id}`} className={`step step-${state}`} onMouseEnter={() => onHover(c.id)}>
      <span className="step-n">{state === "done" ? <Icon name="check" size={16} /> : n}</span>
      <span className="step-name">
        <strong>{c.clinic}</strong>
        <small>{c.regionLabel}</small>
      </span>
      {state === "next" && <span className="tag tag-blue">Next</span>}
      <span className="chev">
        <Icon name="next" size={18} />
      </span>
    </Link>
  );
}

/** One clinic in the table: name, two counts in fixed columns, and where it is in the call cycle. */
function ClinicRow({ c, s }: { c: Clinic; s: Status }) {
  const extra = [c.quiet.length ? "Testing went quiet" : "", c.shaky.length ? "Check tests" : ""].filter(Boolean).join(" · ");
  return (
    <Link to={`/c/${c.id}`} className="trow">
      <span className="t-name">
        <strong>{c.clinic}</strong>
        <small>
          {c.regionLabel}
          {extra ? ` · ${extra}` : ""}
        </small>
      </span>
      <span className={`t-num${c.open ? " t-red" : ""}`}>
        {c.open || "–"}
        <small>follow-ups</small>
      </span>
      <span className={`t-num${c.late ? " t-amber" : ""}`}>
        {c.late || "–"}
        <small>late</small>
      </span>
      <span className={`status status-${s.kind}`}>{s.label}</span>
      <span className="chev">
        <Icon name="next" size={18} />
      </span>
    </Link>
  );
}

/** Home: today's goal and next call on one side, every clinic in a plain table on the other. */
export default function ClinicsPage() {
  const online = useOnline();
  const waiting = usePending().length;
  const [calls] = useState(getCalls);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState(() => localStorage.getItem("pumpup.region") ?? "");
  const [tab, setTab] = useState<"todo" | "done" | "all">("todo");
  const [sel, setSel] = useState<string | null>(() => plan(getCalls(), localStorage.getItem("pumpup.region") ?? "").next?.id ?? null);

  const p = useMemo(() => plan(calls, region), [calls, region]);
  const made = p.done.length;
  const todays = [...p.done, ...p.queue.slice(0, Math.max(0, GOAL - made))];
  // The list shows calls still to make first and finished ones at the bottom. Each keeps its number for the day.
  const listed = [...todays.slice(made), ...p.done];

  const rows = useMemo(() => {
    const list = clinics
      .filter((c) => !region || c.region === region)
      .filter((c) => !q || `${c.name} ${c.clinic}`.toLowerCase().includes(q.toLowerCase()))
      .map((c) => ({ c, s: statusOf(c.id, calls) }));
    // Order by where each clinic is in the call cycle, then A to Z. Never by its numbers.
    return list.sort((a, b) => ORDER[a.s.kind] - ORDER[b.s.kind] || a.c.name.localeCompare(b.c.name));
  }, [q, region, calls]);
  const todo = rows.filter((r) => r.s.kind === "todo" || r.s.kind === "back");
  const done = rows.filter((r) => r.s.kind === "waiting" || r.s.kind === "done");
  const shown = tab === "todo" ? todo : tab === "done" ? done : rows;

  // The globe: every clinic in the region, coloured by its place in the call cycle. Today's calls carry their number.
  const TONE = { todo: "blue", back: "amber", waiting: "grey", done: "green" } as const;
  const points: GlobePoint[] = clinics
    .filter((c) => !region || c.region === region)
    .map((c) => {
      const n = todays.indexOf(c) + 1;
      return { id: c.id, label: c.clinic, lat: c.lat, lon: c.lon, tone: p.done.includes(c) ? "green" : TONE[statusOf(c.id, calls).kind], n: n || undefined };
    });
  const picked = clinics.find((c) => c.id === sel) ?? null;
  const pickedStatus = picked ? statusOf(picked.id, calls) : null;

  const mood: Mood = !online ? "sleepy" : made >= GOAL || !p.next ? "cheer" : "happy";
  const say = !online
    ? "No signal? Keep going. I'll save your calls and send them when you're back in range."
    : !p.next
      ? "Every clinic here has been called. Nice work!"
      : made >= GOAL
        ? `Goal done! ${made} calls logged today. Keep going if you like.`
        : made === 0
          ? `Hi! ${GOAL} calls to make today. First up is ${p.next.clinic}.`
          : `${made} down, ${GOAL - made} to go. Next up is ${p.next.clinic}.`;

  return (
    <div className="screen">
      <header className="top">
        <h1 className="wordmark">
          <span>
            <Icon name="heart" size={24} />
          </span>
          {brand.appName}
        </h1>
        <h1 className="page-title">Today</h1>
        {!online && <span className="pill pill-amber">{waiting ? `${waiting} saved` : "Offline"}</span>}
      </header>

      <div className="body">
        <div className="dash">
          <div className="col dash-a">
            <section className="hero">
              <Mascot mood={mood} size={140} />
              <p className="bubble">{say}</p>
            </section>

            <section className="goal">
              <div className="goal-head">
                <span>Today's goal</span>
                <b>
                  {Math.min(made, GOAL)} of {GOAL} calls
                </b>
              </div>
              <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={Math.min(made, GOAL)}>
                <i style={{ width: `${Math.max(6, (Math.min(made, GOAL) / GOAL) * 100)}%` }} />
              </div>
            </section>

            {p.next && (
              <Link to={`/c/${p.next.id}`} className="btn btn-green btn-big">
                {made === 0 ? "Start calling" : "Next call"}
              </Link>
            )}

          </div>

          <Globe points={points} selected={sel} onSelect={setSel}>
            {picked && pickedStatus ? (
              <div className="globe-card">
                <div className="t-name">
                  <strong>{picked.clinic}</strong>
                  <small>
                    {picked.regionLabel} · {pickedStatus.label}
                  </small>
                </div>
                <div className="globe-nums">
                  <span className={`t-num${picked.open ? " t-red" : ""}`}>
                    {picked.open || "–"}
                    <small>follow-ups open</small>
                  </span>
                  <span className={`t-num${picked.late ? " t-amber" : ""}`}>
                    {picked.late || "–"}
                    <small>injections late</small>
                  </span>
                  <span className="t-num t-blue">
                    {picked.due || "–"}
                    <small>due in 14 days</small>
                  </span>
                </div>
                <Link to={`/c/${picked.id}`} className="btn">
                  Open clinic
                </Link>
              </div>
            ) : (
              <p className="globe-card globe-hint">Tap a clinic on the globe.</p>
            )}
          </Globe>

          <section className="panel dash-s">
              {listed.map((c) => (
                <Step key={c.id} c={c} n={todays.indexOf(c) + 1} onHover={setSel} state={p.done.includes(c) ? "done" : c === p.next ? "next" : "later"} />
              ))}
          </section>
        </div>

        <section className="panel">
              <div className="panel-head">
                <h2>All clinics</h2>
                <div className="toolbar">
                  <label className="search">
                    <Icon name="search" size={20} />
                    <input type="search" placeholder="Find a clinic" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a clinic" />
                  </label>
                  <select
                    aria-label="Region"
                    value={region}
                    onChange={(e) => {
                      setRegion(e.target.value);
                      localStorage.setItem("pumpup.region", e.target.value);
                    }}
                  >
                    <option value="">All regions</option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="seg" role="tablist">
                  <button role="tab" aria-selected={tab === "todo"} onClick={() => setTab("todo")}>
                    To call <b>{todo.length}</b>
                  </button>
                  <button role="tab" aria-selected={tab === "done"} onClick={() => setTab("done")}>
                    Called <b>{done.length}</b>
                  </button>
                  <button role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
                    All <b>{rows.length}</b>
                  </button>
                </div>
              </div>
              <div className="thead" aria-hidden>
                <span>Clinic</span>
                <span>Follow-ups open</span>
                <span>Injections late</span>
                <span>Status</span>
                <span />
              </div>
              {shown.length === 0 && <p className="empty">{tab === "todo" ? "Every clinic here has been called." : tab === "done" ? "No calls logged yet." : "No clinics match."}</p>}
              {shown.map(({ c, s }) => (
                <ClinicRow key={c.id} c={c} s={s} />
              ))}
            </section>
            <p className="note">
              Injection counts after mid-November are incomplete in this data; see the Heatmap (as of 16 Nov).{" "}
              Clinics are listed by where they are in the call cycle, then A to Z. They are never ranked by their numbers. Counts only, no patient names. The counts are as at{" "}
              {new Date(TODAY + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}, the last day in the data.
            </p>
      </div>
    </div>
  );
}
