import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Guide from "../components/Guide";
import Icon, { type IconName } from "../components/Icons";
import { brand } from "../brand";
import { sync, useOnline, usePending } from "../lib/outbox";

const NAME_KEY = "pip.userName";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const actions: { to: string; icon: IconName; title: string; text: string; primary?: boolean }[] = [
  { to: "/record", icon: "record", title: "Add a record", text: "Works with no signal", primary: true },
  { to: "/data", icon: "data", title: "Look at the data", text: "Upload and search tables" },
  { to: "/ask", icon: "ask", title: "Ask a question", text: "In plain words" },
  { to: "/trends", icon: "trends", title: "See the trends", text: "Charts that update" },
];

export default function HomePage() {
  const online = useOnline();
  const pending = usePending().length;
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [draft, setDraft] = useState("");

  function saveName(e: FormEvent) {
    e.preventDefault();
    const n = draft.trim();
    if (!n) return;
    localStorage.setItem(NAME_KEY, n);
    setName(n);
  }

  return (
    <>
      <Guide big mood={!online ? "sleepy" : pending > 0 ? "thinking" : "happy"}>
        <strong>
          {greeting()}
          {name ? `, ${name}` : ""}!
        </strong>
        <br />
        {!online
          ? "No signal right now. That's okay: keep working and I'll keep everything safe on this phone."
          : pending > 0
            ? `I'm holding ${pending} ${pending === 1 ? "record" : "records"} to send. Tap "Send now" when you're ready.`
            : name
              ? "Everything is sent and safe. What would you like to do?"
              : `I'm ${brand.mascotName}. I'll walk with you through each step.`}
      </Guide>

      {!name && (
        <form className="card" onSubmit={saveName}>
          <label className="field">
            <span>What should I call you?</span>
            <div className="row gap">
              <input className="grow" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your first name" autoComplete="given-name" />
              <button className="primary" disabled={!draft.trim()}>
                Save
              </button>
            </div>
          </label>
          <p className="muted small">Stays on this phone only.</p>
        </form>
      )}

      <section className="actions">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className={`action${a.primary ? " action-primary" : ""}`}>
            <span className="action-icon">
              <Icon name={a.icon} size={26} />
            </span>
            <strong>{a.title}</strong>
            <span className="small">{a.text}</span>
          </Link>
        ))}
      </section>

      <section className="card">
        <div className="row between gap">
          <div>
            <h3>{pending > 0 ? `${pending} waiting to send` : "All records sent"}</h3>
            <p className="muted small">{online ? "You're online." : "You're offline. Records are saved on this phone."}</p>
          </div>
          {pending > 0 && (
            <button onClick={() => void sync()} disabled={!online}>
              Send now
            </button>
          )}
        </div>
      </section>
    </>
  );
}
