import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import Mascot, { type Mood } from "../components/Mascot";
import { brand } from "../brand";
import { clinics, getCalls, GOAL, plan, regions, statusOf, TODAY, type Clinic, type Status } from "../lib/clinics";
import { useOnline, usePending } from "../lib/outbox";

const ORDER = { back: 0, todo: 1, waiting: 2, done: 3 } as const;
const BADGE: Record<Status["kind"] | "tick", { icon: string; tone: string }> = {
  tick: { icon: "check", tone: "green" },
  todo: { icon: "phone", tone: "blue" },
  back: { icon: "clock", tone: "amber" },
  waiting: { icon: "clock", tone: "grey" },
  done: { icon: "check", tone: "green" },
};

function Row({ c, s, tick }: { c: Clinic; s: Status; tick?: boolean }) {
  const b = BADGE[tick ? "tick" : s.kind];
  return (
    <Link to={`/c/${c.id}`} className={`row${tick ? " row-ticked" : ""}`}>
      <span className={`badge badge-${b.tone}`}>
        <Icon name={b.icon} />
      </span>
      <div className="row-main">
        <strong>{c.clinic}</strong>
        <span className="muted">
          {c.regionLabel} · {tick ? "Called today" : s.label}
        </span>
        <div className="tags">
          {c.open > 0 && <span className="tag tag-red">{c.open} follow-ups open</span>}
          {c.late > 0 && <span className="tag tag-amber">{c.late} injections late</span>}
          {c.quiet.length > 0 && <span className="tag">Testing went quiet</span>}
          {c.shaky.length > 0 && <span className="tag">Check tests</span>}
        </div>
      </div>
      <span className="chev">
        <Icon name="next" size={20} />
      </span>
    </Link>
  );
}

/** Home: today's goal, the next call, and every clinic. */
export default function ClinicsPage() {
  const online = useOnline();
  const waiting = usePending().length;
  const [calls] = useState(getCalls);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState(() => localStorage.getItem("pumpup.region") ?? "");
  const [tab, setTab] = useState<"todo" | "done" | "all">("todo");

  const p = useMemo(() => plan(calls, region), [calls, region]);
  const made = p.done.length;
  const todays = [...p.done, ...p.queue.slice(0, Math.max(0, GOAL - made))];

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
        <div className="pills">
          <span className="pill pill-green">
            <Icon name="phone" size={16} />
            {made}/{GOAL}
          </span>
          {!online && <span className="pill pill-amber">{waiting ? `${waiting} saved` : "Offline"}</span>}
        </div>
      </header>

      <div className="body">
       <div className="cols">
        <div className="col col-main">
        <section className="hero">
          <Mascot mood={mood} size={104} />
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

        <div className="sec-head">
          <h2>Today's calls</h2>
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
        <div className="stack">
          {todays.map((c) => (
            <Row key={c.id} c={c} s={statusOf(c.id, calls)} tick={p.done.includes(c)} />
          ))}
        </div>

        </div>
        <div className="col col-wide">
        <div className="sec-head">
          <h2>All clinics</h2>
        </div>
        <label className="search">
          <Icon name="search" size={20} />
          <input type="search" placeholder="Find a clinic" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a clinic" />
        </label>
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
        {shown.length === 0 && <p className="empty">{tab === "todo" ? "Every clinic here has been called." : tab === "done" ? "No calls logged yet." : "No clinics match."}</p>}
        <div className="stack">
          {shown.map(({ c, s }) => (
            <Row key={c.id} c={c} s={s} />
          ))}
        </div>
        <p className="note">
          Clinics are listed by where they are in the call cycle, then A to Z. They are never ranked by their numbers. Counts only, no patient names. The counts are as at{" "}
          {new Date(TODAY + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}, the last day in the data.
        </p>
        </div>
       </div>
      </div>
    </div>
  );
}
