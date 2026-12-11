import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";
import Icon, { type IconName } from "../components/Icons";
import { brand } from "../brand";
import { sync, useOnline, usePending, type Entry } from "../lib/outbox";

const NAME_KEY = "pip.userName";
const DAY = 86_400_000;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const quick: { to: string; icon: IconName; label: string; primary?: boolean }[] = [
  { to: "/record", icon: "record", label: "Add a record", primary: true },
  { to: "/ask", icon: "ask", label: "Ask a question" },
  { to: "/trends", icon: "trends", label: "See trends" },
  { to: "/data", icon: "upload", label: "Upload data" },
];

export default function HomePage() {
  const online = useOnline();
  const pending = usePending();
  const [synced, setSynced] = useState<Entry[]>([]);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [draft, setDraft] = useState("");

  useEffect(() => {
    const load = () =>
      fetch("/api/entries?limit=100")
        .then((r) => r.json() as Promise<{ entries: Entry[] }>)
        .then((b) => setSynced(b.entries))
        .catch(() => undefined); // offline: pending only
    void load();
    window.addEventListener("entries-synced", load);
    return () => window.removeEventListener("entries-synced", load);
  }, []);

  function saveName(e: FormEvent) {
    e.preventDefault();
    const n = draft.trim();
    if (!n) return;
    localStorage.setItem(NAME_KEY, n);
    setName(n);
  }

  // Last 7 days, oldest first, with how many records were made each day.
  const { week, total, recent } = useMemo(() => {
    const pendingIds = new Set(pending.map((e) => e.id));
    const all = [...pending, ...synced.filter((e) => !pendingIds.has(e.id))];
    const counts = new Map<string, number>();
    for (const e of all) {
      const k = dayKey(new Date(e.created_at));
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const today = new Date();
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getTime() - (6 - i) * DAY);
      return { d, n: counts.get(dayKey(d)) ?? 0, today: i === 6 };
    });
    const recent = all
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 4)
      .map((e) => ({ ...e, waiting: pendingIds.has(e.id) }));
    return { week, total: week.reduce((s, x) => s + x.n, 0), recent };
  }, [pending, synced]);

  const mood = !online ? "sleepy" : pending.length > 0 ? "thinking" : "happy";
  const line = !online
    ? "No signal right now. Keep going. I'll keep everything safe on this phone."
    : pending.length > 0
      ? `I'm holding ${pending.length} ${pending.length === 1 ? "record" : "records"} for you, ready to send.`
      : name
        ? "Everything is sent and safe. What shall we do?"
        : "I'll walk with you through each step.";

  return (
    <>
      <header className="hometop">
        <span className="pill">{new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>
        <span className={`pill status ${!online ? "status-off" : pending.length ? "status-wait" : "status-ok"}`}>
          <i />
          {!online ? "Offline" : pending.length ? `${pending.length} to send` : "Online"}
        </span>
      </header>

      <section className="stage">
        <div className="stage-art">
          <Mascot mood={mood} size={232} />
        </div>
        <h1 className="display">
          {name ? (
            <>
              {greeting()},<br />
              {name}
            </>
          ) : (
            <>Hey! I'm {brand.mascotName}</>
          )}
        </h1>
        <p className="lead">{line}</p>

        {!name && (
          <form className="namebar" onSubmit={saveName}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What should I call you?" aria-label="Your first name" autoComplete="given-name" />
            <button className="round round-ink" aria-label="Save name" disabled={!draft.trim()}>
              <Icon name="send" size={20} />
            </button>
          </form>
        )}
      </section>

      <div className="chips" role="list">
        {quick.map((q) => (
          <Link key={q.to} to={q.to} role="listitem" className={`chip${q.primary ? " chip-ink" : ""}`}>
            <Icon name={q.icon} size={18} />
            {q.label}
          </Link>
        ))}
      </div>

      <section className="card">
        <div className="row between">
          <div>
            <p className="label">This week</p>
            <p className="stat">
              {total} <span>{total === 1 ? "record" : "records"}</span>
            </p>
          </div>
          {pending.length > 0 && (
            <button className="btn btn-soft" onClick={() => void sync()} disabled={!online}>
              <Icon name="sync" size={16} /> Send {pending.length}
            </button>
          )}
        </div>
        <div className="week">
          {week.map((w) => (
            <div key={w.d.toISOString()} className={`day${w.today ? " day-today" : ""}${w.n ? " day-has" : ""}`}>
              <span>{w.d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
              <b>{w.d.getDate()}</b>
              <i>{w.n || ""}</i>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="row between">
          <p className="label">Latest records</p>
          <Link to="/record" className="link">
            Add new
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="muted">Nothing here yet. Your first record will show up here.</p>
        ) : (
          <ul className="list">
            {recent.map((e) => (
              <li key={e.id} className="list-item">
                <span className={`glyph tone-${e.category}`}>{e.title.slice(0, 1).toUpperCase()}</span>
                <div className="grow">
                  <strong>{e.title}</strong>
                  <div className="muted small">
                    {e.category} · {new Date(e.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </div>
                </div>
                <span className={`tag ${e.waiting ? "tag-wait" : "tag-ok"}`}>{e.waiting ? "Waiting" : "Sent"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
