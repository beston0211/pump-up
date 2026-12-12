import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Icon from "../components/Icon";
import Mascot, { type Mood } from "../components/Mascot";
import { addCall, clinics, getCalls, getContact, GOAL, plan, setContact, statusOf, type PointKind } from "../lib/clinics";
import { pct } from "../lib/insights";
import { useOnline } from "../lib/outbox";

const OUTCOMES = [
  { label: "Spoke to the clinic lead", icon: "chat", tone: "green" },
  { label: "Left a message", icon: "speaker", tone: "blue" },
  { label: "No answer", icon: "x", tone: "amber" },
];
const BACK: { label: string; days: number | null }[] = [
  { label: "Tomorrow", days: 1 },
  { label: "In 3 days", days: 3 },
  { label: "In a week", days: 7 },
  { label: "No need to call back", days: null },
];
const POINT: Record<PointKind, { icon: string; tone: string }> = {
  followup: { icon: "heart", tone: "red" },
  visitor: { icon: "person", tone: "blue" },
  untreated: { icon: "alert", tone: "red" },
  late: { icon: "clock", tone: "amber" },
  due: { icon: "plus", tone: "blue" },
  quiet: { icon: "pulse", tone: "grey" },
  machine: { icon: "alert", tone: "amber" },
  training: { icon: "person", tone: "amber" },
  thanks: { icon: "star", tone: "green" },
};
type Step = "outcome" | "raised" | "back" | "done";
const PROGRESS: Record<Step, number> = { outcome: 12, raised: 45, back: 78, done: 100 };
const CONFETTI = ["#2a75f3", "#22a55b", "#ffb429", "#ff5a5f"];

/** One clinic: what to raise, who to call, then a three-tap flow to log the call. */
export default function ClinicCallPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const online = useOnline();
  const c = clinics.find((x) => x.id === id);
  const [calls, setCalls] = useState(getCalls);
  const [contact, setC] = useState(() => getContact(id));
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [outcome, setOutcome] = useState("");
  const [ticked, setTicked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [back, setBack] = useState<number | null | undefined>(undefined);
  const [speaking, setSpeaking] = useState(false);

  if (!c) return <p className="empty">Clinic not found.</p>;
  const s = statusOf(c.id, calls);
  const mine = calls.filter((x) => x.clinic === c.id);
  const when = (d: string) => new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  function start() {
    setOutcome("");
    setTicked([]);
    setNote("");
    setBack(undefined);
    setStep("outcome");
    window.scrollTo(0, 0);
  }
  async function save() {
    const raised = outcome === OUTCOMES[0].label && ticked.length ? `Raised ${ticked.length} of ${c!.points.length}.` : "";
    setCalls(await addCall(c!, outcome, [raised, note.trim()].filter(Boolean).join(" "), back ?? null));
    setStep("done");
  }
  function listen() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const u = new SpeechSynthesisUtterance(`${c!.clinic}. ${c!.points.map((p) => p.text).join(" ")}`);
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }

  // ---- Logging a call: one question per screen ----
  if (step) {
    const p = plan(calls, localStorage.getItem("pumpup.region") ?? "");
    const made = p.done.length;
    const ask =
      step === "outcome"
        ? "Did you get through?"
        : step === "raised"
          ? "Tick what you talked about."
          : step === "back"
            ? "When should we call back?"
            : !online
              ? "Saved on this phone. I'll send it when you're back in range."
              : made >= GOAL
                ? "That's today's goal done. You're a star!"
                : `Nice one! ${made} of ${GOAL} calls done today.`;
    return (
      <div className="screen flow">
        <header className="flowbar">
          <button className="icon" onClick={() => (step === "done" ? navigate("/") : setStep(null))} aria-label="Close">
            <Icon name="x" size={20} />
          </button>
          <div className="meter">
            <i style={{ width: `${PROGRESS[step]}%` }} />
          </div>
        </header>

        <div className="body flow-body">
          {step === "done" ? (
            <section className="party">
              <div className="confetti" aria-hidden>
                {Array.from({ length: 18 }, (_, i) => (
                  <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % 4], animationDelay: `${(i % 6) * 0.12}s` }} />
                ))}
              </div>
              <Mascot mood="cheer" size={168} />
              <h1>Call logged!</h1>
              <p className="bubble bubble-plain">{ask}</p>
              <div className="grid grid-2">
                <div className="stat stat-green">
                  <b>
                    {made}/{GOAL}
                  </b>
                  <span>Calls today</span>
                </div>
                <div className="stat stat-blue">
                  <b>{back == null ? "None" : back === 1 ? "Tomorrow" : `${back} days`}</b>
                  <span>Call back</span>
                </div>
              </div>
            </section>
          ) : (
            <>
              <section className="hero">
                <Mascot mood="thinking" size={88} />
                <p className="bubble">{ask}</p>
              </section>
              <p className="eyebrow">{c.clinic}</p>

              {step === "outcome" && (
                <div className="stack">
                  {OUTCOMES.map((o) => (
                    <button
                      key={o.label}
                      className="pick"
                      onClick={() => {
                        setOutcome(o.label);
                        setStep(o === OUTCOMES[0] ? "raised" : "back");
                      }}
                    >
                      <span className={`badge badge-${o.tone}`}>
                        <Icon name={o.icon} />
                      </span>
                      {o.label}
                    </button>
                  ))}
                </div>
              )}

              {step === "raised" && (
                <>
                  <div className="stack">
                    {c.points.map((pt, i) => {
                      const on = ticked.includes(i);
                      return (
                        <button key={pt.text} className={`pick pick-check${on ? " on" : ""}`} aria-pressed={on} onClick={() => setTicked(on ? ticked.filter((t) => t !== i) : [...ticked, i])}>
                          <span className="box">{on && <Icon name="check" size={18} />}</span>
                          <span>{pt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                  <label className="field">
                    <span>What did they say they will do? (optional)</span>
                    <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Will recall the open follow-ups this week" />
                  </label>
                </>
              )}

              {step === "back" && (
                <div className="stack">
                  {BACK.map((b) => (
                    <button key={b.label} className={`pick${back === b.days ? " on" : ""}`} aria-pressed={back === b.days} onClick={() => setBack(b.days)}>
                      <span className={`badge badge-${b.days == null ? "grey" : "amber"}`}>
                        <Icon name={b.days == null ? "check" : "clock"} />
                      </span>
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <footer className="foot">
          {step === "raised" && (
            <button className="btn btn-green btn-big" onClick={() => setStep("back")}>
              Continue
            </button>
          )}
          {step === "back" && (
            <button className="btn btn-green btn-big" disabled={back === undefined} onClick={() => void save()}>
              {online ? "Save call" : "Save on this phone"}
            </button>
          )}
          {step === "done" && (
            <>
              {p.next && (
                <button
                  className="btn btn-green btn-big"
                  onClick={() => {
                    setStep(null);
                    navigate(`/c/${p.next!.id}`);
                  }}
                >
                  Next: {p.next.name}
                </button>
              )}
              <Link to="/" className="btn btn-quiet btn-big">
                Back to my calls
              </Link>
            </>
          )}
        </footer>
      </div>
    );
  }

  // ---- The clinic at a glance ----
  const things = c.points[0].kind === "thanks" ? 0 : c.points.length;
  const mood: Mood = s.kind === "waiting" ? "thinking" : s.kind === "done" ? "cheer" : "happy";
  const say =
    s.kind === "back"
      ? `Time to call ${c.name} back.`
      : s.kind === "waiting"
        ? `You've called. ${s.label}.`
        : s.kind === "done"
          ? "All sorted here for now."
          : things
            ? `${things} ${things === 1 ? "thing" : "things"} to raise with ${c.name}. Have a read, then give them a ring.`
            : `Nothing outstanding at ${c.name}. A good time for a thank-you call.`;

  return (
    <div className="screen">
      <header className="bar">
        <button className="icon" onClick={() => navigate("/")} aria-label="Back to my calls">
          <Icon name="back" size={20} />
        </button>
        <div>
          <strong>{c.clinic}</strong>
          <span className="muted">
            {c.name} · {c.regionLabel}
          </span>
        </div>
      </header>

      <div className="body">
        <section className="hero">
          <Mascot mood={mood} size={88} />
          <p className="bubble">
            {say}
            {s.last && (
              <small>
                Last call {when(s.last.at)}: {s.last.outcome.toLowerCase()}.{s.last.note ? ` “${s.last.note}”` : ""}
              </small>
            )}
          </p>
        </section>

        <div className="sec-head">
          <h2>What to raise</h2>
          <button className="link" onClick={listen}>
            <Icon name="speaker" size={18} />
            {speaking ? "Stop" : "Listen"}
          </button>
        </div>
        <div className="stack">
          {c.points.map((pt) => (
            <div key={pt.text} className="point">
              <span className={`badge badge-${POINT[pt.kind].tone}`}>
                <Icon name={POINT[pt.kind].icon} />
              </span>
              <p>{pt.text}</p>
            </div>
          ))}
        </div>
        <p className="note">These are prompts for a conversation. The clinic decides who to see and when.</p>

        <div className="sec-head">
          <h2>Who to call</h2>
          <button className="link" onClick={() => setEditing(!editing)}>
            {editing ? "Done" : contact.name || contact.phone ? "Edit" : "Add"}
          </button>
        </div>
        <section className="card">
          {editing ? (
            <div className="fields">
              <input placeholder="Name of the person in charge" value={contact.name} onChange={(e) => { const v = { ...contact, name: e.target.value }; setC(v); setContact(c.id, v); }} />
              <input placeholder="Phone" inputMode="tel" value={contact.phone} onChange={(e) => { const v = { ...contact, phone: e.target.value }; setC(v); setContact(c.id, v); }} />
            </div>
          ) : contact.name || contact.phone ? (
            <div className="who">
              <span className="badge badge-blue">
                <Icon name="person" />
              </span>
              <p>
                <strong>{contact.name || "Clinic lead"}</strong>
                {contact.phone && <span className="muted">{contact.phone}</span>}
              </p>
            </div>
          ) : (
            <p className="muted">No contact saved yet. The dataset has none, so add your own. It stays on this phone.</p>
          )}
        </section>

        <div className="sec-head">
          <h2>The numbers</h2>
        </div>
        <section className="grid">
          <div className={`stat${c.open ? " stat-red" : ""}`}>
            <b>{c.open}</b>
            <span>Follow-ups open</span>
          </div>
          <div className={`stat${c.late ? " stat-amber" : ""}`}>
            <b>{c.late}</b>
            <span>Injections late</span>
          </div>
          <div className="stat stat-blue">
            <b>{c.due}</b>
            <span>Due in 14 days</span>
          </div>
          <div className="stat">
            <b>{c.onTime == null ? "–" : `${c.onTime}%`}</b>
            <span>Injections on time{c.onTimeBefore != null ? ` (was ${c.onTimeBefore}%)` : ""}</span>
          </div>
          <div className="stat">
            <b>{c.latest.tests}</b>
            <span>Tests, Sep to Nov</span>
          </div>
          <div className="stat">
            <b>{c.latest.positive >= 20 ? `${pct(c.latest.sameDay, c.latest.positive)}%` : `${c.latest.sameDay} of ${c.latest.positive}`}</b>
            <span>Treated same day</span>
          </div>
        </section>
        <Link to={`/clinic?place=${c.id}`} className="rowlink">
          Full read-out and charts <Icon name="next" size={20} />
        </Link>

        {mine.length > 0 && (
          <>
            <div className="sec-head">
              <h2>Call log</h2>
            </div>
            <section className="card">
              <ul className="log">
                {mine.map((m) => (
                  <li key={m.id}>
                    <strong>{m.outcome}</strong>
                    <span className="muted">
                      {when(m.at)}
                      {m.next ? ` · call back ${m.next}` : ""}
                    </span>
                    {m.note && <p>{m.note}</p>}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>

      <footer className="foot">
        {contact.phone && (
          <a className="btn btn-big" href={`tel:${contact.phone.replace(/\s+/g, "")}`}>
            <Icon name="phone" size={20} /> Call {contact.name.split(" ")[0] || "now"}
          </a>
        )}
        <button className="btn btn-green btn-big" onClick={start}>
          Log this call
        </button>
      </footer>
    </div>
  );
}
