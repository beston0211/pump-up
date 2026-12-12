import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import Mascot from "../components/Mascot";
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
const STATUS = { ok: { label: "Working", tone: "green", icon: "check" }, check: { label: "Needs a look", tone: "amber", icon: "alert" }, silent: { label: "Gone quiet", tone: "red", icon: "pulse" } } as const;
const FAILED = new Set(["Invalid", "Indeterminate", "Aborted"]);
const names = (list: Machine[]) => list.map((x) => x.clinic).join(", ");
const ago = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);
const clock = (t: string) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
  const [filter, setFilter] = useState<"issues" | "all">("issues");
  // The feed replays the latest messages in the data, one every few seconds, so the page shows how a live line would look.
  const [shown, setShown] = useState(8);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(m.feed.length);
    const t = setInterval(() => setShown((n) => (n >= m.feed.length ? 8 : n + 1)), 2600);
    return () => clearInterval(t);
  }, []);
  const feed = m.feed.slice(Math.max(0, shown - 9), shown).reverse();

  const issues = m.fleet.filter((x) => x.status !== "ok");
  const silent = m.fleet.filter((x) => x.status === "silent"), check = m.fleet.filter((x) => x.status === "check");
  const list = [...silent, ...check, ...(filter === "all" ? m.fleet.filter((x) => x.status === "ok") : [])];
  const failPct = Math.round((s.failed90 / s.runs90) * 100);
  const say = issues.length
    ? `${s.ok} of ${s.total} machines are working well. ${[silent.length ? `${silent.length} ${silent.length === 1 ? "has" : "have"} gone quiet` : "", check.length ? `${check.length} ${check.length === 1 ? "needs" : "need"} a look` : ""].filter(Boolean).join(" and ")}.`
    : `All ${s.total} machines are working well.`;

  const aware: { icon: string; tone: string; text: string }[] = [];
  if (silent.length) aware.push({ icon: "pulse", tone: "red", text: `${plural(silent.length, "machine has", "machines have")} sent nothing for more than three weeks: ${names(silent)}. It may be switched off, out of cartridges or off the network.` });
  if (check.length) aware.push({ icon: "alert", tone: "amber", text: `${plural(check.length, "machine is", "machines are")} failing more often than usual: ${names(check)}. Ask if the machine or the cartridges need a check.` });
  aware.push({ icon: "clock", tone: "blue", text: `${s.failed90} of ${s.runs90} runs failed in the last 90 days (${failPct}%). A repeat worked ${m.repeatWorked} of ${m.repeated} times, and cost about ${m.repeatMinutes} minutes each.` });
  if (s.aborts90.length) aware.push({ icon: "x", tone: "grey", text: `${s.aborts90.map((a) => `${a.n} ${a.label.replace("Aborted", "stopped").toLowerCase()}`).join(" and ")} in the last 90 days.` });
  aware.push(s.expired90 ? { icon: "alert", tone: "amber", text: `${plural(s.expired90, "run", "runs")} used a cartridge past its expiry date.` } : { icon: "check", tone: "green", text: "No run in the last 90 days used a cartridge past its expiry date." });
  aware.push({ icon: "check", tone: "green", text: `${s.duplicates} messages arrived twice. Each is counted once.${s.versions.length === 1 ? ` Every machine is on software ${s.versions[0].label}.` : ` Machines are on ${s.versions.length} different software versions.`}` });

  return (
    <div className="screen">
      <header className="top">
        <h1 className="page-title page-title-m">Machines</h1>
        <span className="pill">
          <i className="live-dot" /> as at {new Date(s.today + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
        </span>
      </header>

      <div className="body">
        <section className="hero">
          <Mascot mood={silent.length ? "worried" : issues.length ? "thinking" : "cheer"} size={96} />
          <p className="bubble">{say}</p>
        </section>

        <section className="grid grid-4">
          <div className="stat stat-green">
            <b>{s.ok}</b>
            <span>Working well</span>
          </div>
          <div className={`stat${s.check ? " stat-amber" : ""}`}>
            <b>{s.check}</b>
            <span>Need a look</span>
          </div>
          <div className={`stat${s.silent ? " stat-red" : ""}`}>
            <b>{s.silent}</b>
            <span>Gone quiet</span>
          </div>
          <div className="stat">
            <b>{failPct}%</b>
            <span>
              Runs failed, 90 days ({s.failed90} of {s.runs90})
            </span>
          </div>
        </section>

        <div className="cols cols-mach">
          <div className="col">
            <div className="sec-head">
              <h2>What to be aware of</h2>
            </div>
            <div className="stack">
              {aware.map((a) => (
                <div key={a.text} className="point">
                  <span className={`badge badge-${a.tone}`}>
                    <Icon name={a.icon} />
                  </span>
                  <p>{a.text}</p>
                </div>
              ))}
            </div>

            <div className="sec-head">
              <h2>Every machine</h2>
              <div className="seg seg-2" role="tablist">
                <button role="tab" aria-selected={filter === "issues"} onClick={() => setFilter("issues")}>
                  To check <b>{issues.length}</b>
                </button>
                <button role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
                  All <b>{m.fleet.length}</b>
                </button>
              </div>
            </div>
            <section className="panel">
              {list.length === 0 && <p className="empty">Nothing to check. Every machine is reporting.</p>}
              {list.map((x) => (
                <Row key={x.device} x={x} />
              ))}
            </section>
            <p className="note">
              Gone quiet means no message for more than 21 days. Needs a look means 3 or more failed runs making up 10% or more of the last 90 days, or a run on an out-of-date cartridge. Machines are
              listed A to Z within each group. A person decides what to do.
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
                    <span className={`fdot fdot-${bad ? "amber" : f.result === "Detected" ? "red" : "green"}`} />
                    <div className="t-name">
                      <strong>{f.clinic}</strong>
                      <small>
                        {clock(f.time)} · {f.device}
                        {f.repeat ? " · repeat run" : ""}
                      </small>
                    </div>
                    <span className={`tag ${bad ? "tag-amber" : f.result === "Detected" ? "tag-red" : "tag-green"}`}>
                      {bad ? (f.abort ? f.abort.replace("Aborted", "Stopped") : `Run failed: ${f.result.toLowerCase()}`) : f.result === "Detected" ? "Strep A found" : "Not found"}
                    </span>
                  </div>
                );
              })}
            </section>
            <p className="note">This replays the latest {m.feed.length} analyser messages in the data, one every few seconds, to show how a live line from the machines would look. Results carry no patient names.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
