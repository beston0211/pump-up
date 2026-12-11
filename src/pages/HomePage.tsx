import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";
import Icon, { type IconName } from "../components/Icons";
import { brand } from "../brand";
import { sync, useOnline, usePending } from "../lib/outbox";

const NAME_KEY = "pip.userName";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const tiles: { to: string; icon: IconName; title: string; text: string; tone: string }[] = [
  { to: "/data", icon: "data", title: "Data", text: "Upload a file and search every row", tone: "tile-mint tile-tall" },
  { to: "/ask", icon: "ask", title: "Ask", text: "In plain words", tone: "tile-peach" },
  { to: "/trends", icon: "trends", title: "Trends", text: "Live charts", tone: "tile-sky" },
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

  const mood = !online ? "sleepy" : pending > 0 ? "thinking" : "happy";
  const line = !online
    ? "No signal right now. Keep working. I'll keep everything safe on this phone."
    : pending > 0
      ? `I'm holding ${pending} ${pending === 1 ? "record" : "records"} for you, ready to send.`
      : name
        ? "Everything is sent and safe. What's next?"
        : `I'm ${brand.mascotName}. I'll walk with you through each step.`;

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">{greeting()}</p>
          <h2>{name || "Hello there"}</h2>
          <p>{line}</p>
          <Link to="/record" className="btn btn-ink">
            Add a record <Icon name="arrow" size={18} stroke={2.5} />
          </Link>
        </div>
        <div className="hero-art">
          <Mascot mood={mood} size={168} />
        </div>
      </section>

      {!name && (
        <form className="namebar" onSubmit={saveName}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What should I call you?" aria-label="Your first name" autoComplete="given-name" />
          <button className="icon-btn" aria-label="Save name" disabled={!draft.trim()}>
            <Icon name="check" size={20} stroke={2.5} />
          </button>
        </form>
      )}

      <section className={`syncbar ${pending > 0 ? "syncbar-wait" : ""}`}>
        <span className="syncbar-icon">
          <Icon name={pending > 0 ? "cloud" : "check"} size={20} stroke={2.4} />
        </span>
        <div className="grow">
          <strong>{pending > 0 ? `${pending} waiting to send` : "All records sent"}</strong>
          <div className="muted small">{online ? "You're online" : "Offline. Saved on this phone"}</div>
        </div>
        {pending > 0 && (
          <button className="btn-sm" onClick={() => void sync()} disabled={!online}>
            Send now
          </button>
        )}
      </section>

      <section className="bento">
        {tiles.map((t) => (
          <Link key={t.to} to={t.to} className={`tile ${t.tone}`}>
            <span className="tile-icon">
              <Icon name={t.icon} size={22} />
            </span>
            <span className="tile-arrow">
              <Icon name="arrow" size={18} />
            </span>
            <strong>{t.title}</strong>
            <span>{t.text}</span>
          </Link>
        ))}
      </section>
    </>
  );
}
