import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import { clinics } from "../lib/clinics";
import { insights } from "../lib/insights";

/**
 * Machines: is every clinic's test analyser working? One row per machine, what to be aware of, and a feed of messages.
 * Rules: "gone quiet" = no message for more than 21 days. "Needs a look" = 3 or more failed runs making up 10% or more
 * of the last 90 days, or a run on a cartridge past its expiry date. Everything comes from the analysers' own messages.
 */
interface Machine {
  device: string; clinic: string; software: string; lot: string; tubeExpiry: string; runs: number; recent: number; failed: number;
  lastTime: string; lastResult: string; silentDays: number; status: "ok" | "check" | "silent"; reasons: string[]; weeks: [number, number][];
}
interface Msg { time: string; clinic: string; device: string; result: string; ct: number | null; abort: string | null; lot: string; repeat: boolean }
interface Tally { label: string; n: number }
const m = (insights as unknown as {
  machines: {
    fleet: Machine[]; feed: Msg[]; repeated: number; repeatWorked: number; repeatMinutes: number;
    summary: { today: string; total: number; ok: number; check: number; silent: number; runs90: number; failed90: number; expired90: number; aborts90: Tally[]; duplicates: number; versions: Tally[] };
  };
}).machines;
const s = m.summary;
const STATUS = { ok: { label: "Working", tone: "green", icon: "check" }, check: { label: "Needs a look", tone: "amber", icon: "alert" }, silent: { label: "No recent message", tone: "amber", icon: "pulse" } } as const;
const FAILED = new Set(["Invalid", "Indeterminate", "Aborted"]);
const ago = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);

function Row({ x }: { x: Machine }) {
  const st = STATUS[x.status];
  const peak = Math.max(1, ...x.weeks.map((w) => w[0]));
  const clinic = clinics.find((c) => c.clinic === x.clinic);
  return (
    <div className={`mrow mrow-${x.status}`}>
      <span className={`badge badge-${st.tone}`}>
        <Icon name={st.icon} />
      </span>
      <div className="t-name">
        <strong>{x.clinic}</strong>
        <small>
          {x.device} · last message {ago(x.silentDays)}
        </small>
        {x.reasons.map((r) => (
          <em key={r}>{r}</em>
        ))}
        {x.status !== "ok" && clinic && (
          <Link to={`/c/${clinic.id}`} className="link">
            Call the clinic <Icon name="next" size={16} />
          </Link>
        )}
      </div>
      <div className="spark" title="Runs per week, last 12 weeks. Red is failed runs." aria-hidden>
        {x.weeks.map(([runs, failed], i) => (
          <span key={i} style={{ height: `${Math.max(runs ? 14 : 4, (runs / peak) * 100)}%` }} className={runs ? "" : "none"}>
            {failed > 0 && <i style={{ height: `${(failed / runs) * 100}%` }} />}
          </span>
        ))}
      </div>
      <span className="t-num t-runs">
        {x.recent}
        <small>runs, 90 days</small>
      </span>
      <span className={`t-num${x.failed ? " t-amber" : ""}`}>
        {x.failed || "–"}
        <small>failed</small>
      </span>
    </div>
  );
}

export default function MachinesPage() {
  const issues = m.fleet.filter((x) => x.status !== "ok");
  const silent = m.fleet.filter((x) => x.status === "silent"), check = m.fleet.filter((x) => x.status === "check");
  const [filter, setFilter] = useState<"issues" | "all">("issues");
  const [sel, setSel] = useState<string | null>(null);
  // The feed replays the latest messages in the data, one every few seconds, so the page shows how a live line would look.
  const [shown, setShown] = useState(10);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(m.feed.length);
    const t = setInterval(() => setShown((n) => (n >= m.feed.length ? 10 : n + 1)), 2600);
    return () => clearInterval(t);
  }, []);
  const feed = m.feed.slice(Math.max(0, shown - 11), shown).reverse();

  const picked = m.fleet.find((x) => x.device === sel);
  const list = picked ? [picked] : [...silent, ...check, ...(filter === "all" ? m.fleet.filter((x) => x.status === "ok") : [])];
  const failPct = Math.round((s.failed90 / s.runs90) * 100);
  const checks: { ok: boolean; label: string; value: string }[] = [
    { ok: !silent.length, label: "Machines reporting", value: `${s.total - s.silent} of ${s.total}` },
    { ok: failPct < 5, label: "Runs failed, last 90 days", value: `${s.failed90} of ${s.runs90} (${failPct}%)` },
    { ok: true, label: "Repeat runs that worked", value: `${m.repeatWorked} of ${m.repeated}, about ${m.repeatMinutes} min each` },
    { ok: true, label: "Runs stopped, last 90 days", value: s.aborts90.map((a) => `${a.n} ${a.label.replace("Aborted ", "").toLowerCase()}`).join(", ") || "None" },
    { ok: !s.expired90, label: "Runs on out-of-date cartridges", value: s.expired90 ? String(s.expired90) : "None" },
    { ok: true, label: "Messages that arrived twice", value: `${s.duplicates}, each counted once` },
    { ok: s.versions.length === 1, label: "Software", value: s.versions.length === 1 ? `All on ${s.versions[0].label}` : `${s.versions.length} versions in use` },
  ];

  return (
    <div className="screen">
      <header className="top">
        <h1 className="page-title page-title-m">Machines</h1>
        <span className="pill">
          <i className="live-dot" /> as at {new Date(s.today + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
        </span>
      </header>

      <div className="body">
        <section className="panel board">
          <div className="board-head">
            <p className="board-big">
              <b>{s.ok}</b> of {s.total} machines working
            </p>
            <p className="board-key">
              <span><i className="fdot fdot-green" />{s.ok} working</span>
              <span><i className="fdot fdot-amber" />{s.check} to check</span>
              <span><i className="fdot fdot-red" />{s.silent} no recent message</span>
            </p>
          </div>
          <div className="fleet" role="list" aria-label="One square per machine, A to Z by clinic">
            {m.fleet.map((x) => (
              <button key={x.device} role="listitem" className={`sq sq-${x.status}${sel === x.device ? " on" : ""}`} title={`${x.clinic}: ${STATUS[x.status].label.toLowerCase()}`} aria-label={`${x.clinic}: ${STATUS[x.status].label}`} onClick={() => setSel(sel === x.device ? null : x.device)} />
            ))}
          </div>
          <p className="board-hint">One square per machine, A to Z by clinic. Tap a square to see that machine.</p>
        </section>

        <div className="cols cols-mach">
          <div className="col">
            <div className="sec-head">
              <h2>{picked ? "Selected machine" : filter === "issues" ? "Needs attention" : "Every machine"}</h2>
              {picked ? (
                <button className="link" onClick={() => setSel(null)}>
                  Show all
                </button>
              ) : (
                <div className="seg seg-2" role="tablist">
                  <button role="tab" aria-selected={filter === "issues"} onClick={() => setFilter("issues")}>
                    To check <b>{issues.length}</b>
                  </button>
                  <button role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
                    All <b>{m.fleet.length}</b>
                  </button>
                </div>
              )}
            </div>
            <section className="panel">
              {list.length === 0 && <p className="empty">Nothing to check. Every machine is reporting.</p>}
              {list.map((x) => (
                <Row key={x.device} x={x} />
              ))}
            </section>

            <div className="sec-head">
              <h2>Checks</h2>
            </div>
            <section className="panel">
              {checks.map((c) => (
                <div key={c.label} className="kv">
                  <span className={`kv-mark ${c.ok ? "kv-ok" : "kv-warn"}`}>
                    <Icon name={c.ok ? "check" : "alert"} size={14} />
                  </span>
                  <span className="kv-label">{c.label}</span>
                  <b>{c.value}</b>
                </div>
              ))}
            </section>
            <p className="note">
              No recent message means nothing for more than 21 days. A clinic that tests rarely can go that long normally, so it is a prompt to ask, not a fault. To check means 3 or more failed runs making up 10% or more of the last 90 days, or a run on an out-of-date cartridge. A person decides what
              to do.
            </p>
          </div>

          <div className="col">
            <div className="sec-head">
              <h2>
                <i className="live-dot" /> Message feed
              </h2>
            </div>
            <section className="panel feed">
              {feed.map((f, i) => {
                const bad = FAILED.has(f.result);
                return (
                  <div key={f.time + f.device} className={`frow${i === 0 ? " frow-new" : ""}`}>
                    <time>{new Date(f.time).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time>
                    <span className="frow-name">
                      {f.clinic}
                      {f.repeat ? " · repeat" : ""}
                    </span>
                    <span className={`fres ${bad ? "fres-amber" : f.result === "Detected" ? "fres-red" : "fres-green"}`}>
                      <i className={`fdot fdot-${bad ? "amber" : f.result === "Detected" ? "red" : "green"}`} />
                      {bad ? (f.abort ? f.abort.replace("Aborted", "Stopped") : f.result) : f.result === "Detected" ? "Strep A found" : "Not found"}
                    </span>
                  </div>
                );
              })}
            </section>
            <p className="note">A replay of the latest {m.feed.length} analyser messages in the data, one every few seconds, to show how a live line from the machines would look. No patient names.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
