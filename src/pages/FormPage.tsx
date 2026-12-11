import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { saveEntry, useOnline } from "../lib/outbox";

/**
 * Guided record flow: one question per screen, one button at the bottom.
 * To change what gets recorded, edit `steps` (and the saveEntry call below).
 */
type Step =
  | { key: "title" | "note"; ask: string; hint?: string; type: "text" | "textarea"; placeholder?: string; optional?: boolean }
  | { key: "amount"; ask: string; hint?: string; type: "number"; placeholder?: string; optional?: boolean }
  | { key: "category"; ask: string; hint?: string; type: "choice"; options: { value: string; label: string }[]; optional?: boolean };

const steps: Step[] = [
  { key: "title", ask: "What are we recording?", hint: "A short name is fine.", type: "text", placeholder: "e.g. Clinic visit" },
  {
    key: "category",
    ask: "What kind is it?",
    type: "choice",
    options: [
      { value: "general", label: "General" },
      { value: "idea", label: "Idea" },
      { value: "issue", label: "Issue" },
      { value: "feedback", label: "Feedback" },
    ],
  },
  { key: "amount", ask: "Any number to note?", hint: "Skip this if there isn't one.", type: "number", placeholder: "0", optional: true },
  { key: "note", ask: "Anything else?", hint: "I'll write it down.", type: "textarea", placeholder: "Add a note", optional: true },
];

const empty = { title: "", category: "", amount: "", note: "" };

export default function FormPage() {
  const navigate = useNavigate();
  const online = useOnline();
  const [form, setForm] = useState(empty);
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);

  const step = steps[i];
  const value = form[step.key];
  const last = i === steps.length - 1;
  const canContinue = step.optional || value.trim() !== "";

  async function next(patch?: Partial<typeof empty>) {
    const f = { ...form, ...patch };
    setForm(f);
    if (!last) return setI(i + 1);
    await saveEntry({
      title: f.title.trim(),
      category: f.category || "general",
      amount: f.amount === "" ? null : Number(f.amount),
      note: f.note.trim(),
    });
    setDone(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (canContinue) void next();
  }

  if (done) {
    return (
      <Screen tone="green" left="Record" right={online ? "Sending" : "Saved on phone"}>
        <div className="flood">
          <h1 className="mega">Saved.</h1>
          <p className="sub">{online ? "I'm sending it now." : "It's safe on this phone. I'll send it when we're back online."}</p>
          <div className="pip">
            <Mascot mood="cheer" size={220} />
          </div>
        </div>
        <Link to="/" className="cta cta-quiet">
          Back home
        </Link>
        <button
          className="cta"
          onClick={() => {
            setForm(empty);
            setI(0);
            setDone(false);
          }}
        >
          Add another <span>→</span>
        </button>
      </Screen>
    );
  }

  return (
    <Screen
      tone="yellow"
      left={
        <button type="button" onClick={() => (i === 0 ? navigate("/") : setI(i - 1))}>
          {i === 0 ? "✕ Close" : "← Back"}
        </button>
      }
      right={`${i + 1} of ${steps.length}`}
    >
      <form id="flow" className="flood" onSubmit={submit}>
        <div className="bar" aria-hidden>
          <i style={{ width: `${((i + 1) / steps.length) * 100}%` }} />
        </div>
        <div className="q" key={step.key}>
          <h1 className="mega mega-q">{step.ask}</h1>
          {step.hint && <p className="sub">{step.hint}</p>}

          {step.type === "choice" && (
            <div className="opts">
              {step.options.map((o) => (
                <button type="button" key={o.value} className={`opt${value === o.value ? " on" : ""}`} onClick={() => void next({ [step.key]: o.value })}>
                  {o.label} <span>→</span>
                </button>
              ))}
            </div>
          )}
          {step.type === "text" && <input className="big" autoFocus value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />}
          {step.type === "number" && (
            <input className="big big-num" autoFocus type="number" inputMode="decimal" step="any" value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />
          )}
          {step.type === "textarea" && <textarea className="big" autoFocus rows={3} value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />}
        </div>
        <div className="pip">
          <Mascot mood={online ? "happy" : "sleepy"} size={150} />
        </div>
      </form>

      {step.type !== "choice" && (
        <button form="flow" className="cta" disabled={!canContinue}>
          {last ? "Save record" : value.trim() === "" && step.optional ? "Skip" : "Continue"} <span>→</span>
        </button>
      )}
    </Screen>
  );
}
