import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { brand } from "../brand";
import { sync, useOnline, usePending, type Entry } from "../lib/outbox";

const NAME_KEY = "pip.userName";
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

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
        .catch(() => undefined); // offline: count pending only
    void load();
    window.addEventListener("entries-synced", load);
    return () => window.removeEventListener("entries-synced", load);
  }, []);

  const today = useMemo(() => {
    const now = new Date();
    const ids = new Set(pending.map((e) => e.id));
    return [...pending, ...synced.filter((e) => !ids.has(e.id))].filter((e) => sameDay(new Date(e.created_at), now)).length;
  }, [pending, synced]);

  function saveName(e: FormEvent) {
    e.preventDefault();
    const n = draft.trim();
    if (!n) return;
    localStorage.setItem(NAME_KEY, n);
    setName(n);
  }

  const n = pending.length;
  return (
    <Screen tone="tomato" left={brand.appName} right={online ? "● Online" : "○ Offline"}>
      <div className="flood">
        <h1 className="mega">
          G'day
          {name && (
            <>
              <br />
              {name}
            </>
          )}
          .
        </h1>
        <p className="sub">
          {today} {today === 1 ? "record" : "records"} today.
          <br />
          {n ? `${n} waiting to send.` : "Nothing waiting to send."}
          {!online && (
            <>
              <br />
              No signal. All safe on this phone.
            </>
          )}
        </p>
        {!name && (
          <form className="nameline" onSubmit={saveName}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your name?" aria-label="Your first name" autoComplete="given-name" />
            <button aria-label="Save name" disabled={!draft.trim()}>
              →
            </button>
          </form>
        )}
        <div className="pip pip-big">
          <Mascot mood={!online ? "sleepy" : n ? "thinking" : "happy"} size={300} />
        </div>
      </div>

      <nav className="sheet" aria-label="Main">
        <Link to="/record" className="li hot">
          Start a record <span>→</span>
        </Link>
        {n > 0 && (
          <button className="li" onClick={() => void sync()} disabled={!online}>
            Send {n} now <span>↑</span>
          </button>
        )}
        <Link to="/ask" className="li">
          {brand.ask} <span>→</span>
        </Link>
        <Link to="/data" className="li">
          Data <span>→</span>
        </Link>
        <Link to="/trends" className="li">
          Trends <span>→</span>
        </Link>
      </nav>
    </Screen>
  );
}
