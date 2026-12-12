import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { brand } from "../brand";
import { useOnline } from "../lib/outbox";
import { insights } from "../lib/insights";

const NAME_KEY = "pip.userName";

export default function HomePage() {
  const online = useOnline();
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [draft, setDraft] = useState("");
  const all = insights.scopes[0].total;
  const places = insights.scopes.filter((s) => s.kind === "community").length;

  function saveName(e: FormEvent) {
    e.preventDefault();
    const n = draft.trim();
    if (!n) return;
    localStorage.setItem(NAME_KEY, n);
    setName(n);
  }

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
          {all.tests.toLocaleString()} Strep A tests.
          <br />
          {places} communities.
          <br />
          All synthetic.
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
          <Mascot mood={online ? "happy" : "sleepy"} size={300} />
        </div>
      </div>

      <nav className="sheet" aria-label="Main">
        <Link to="/run" className="li hot">
          Today's run <span>→</span>
        </Link>
        <Link to="/clinic" className="li">
          Clinic read-out <span>→</span>
        </Link>
        <Link to="/worked" className="li">
          Did it work? <span>→</span>
        </Link>
        <Link to="/ask" className="li">
          {brand.ask} the data <span>→</span>
        </Link>
        <Link to="/data" className="li">
          Data <span>→</span>
        </Link>
      </nav>
    </Screen>
  );
}
