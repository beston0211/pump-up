import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import Mascot from "../components/Mascot";
import Icon, { type IconName } from "../components/Icons";
import PageHeader from "../components/PageHeader";
import { saveEntry, useOnline } from "../lib/outbox";

/**
 * Guided record flow: Pip asks one question per screen.
 * To change what gets recorded, edit `steps` (and the saveEntry call at the bottom).
 */
type Step =
  | { key: "title" | "note"; ask: string; hint?: string; type: "text" | "textarea"; placeholder?: string; optional?: boolean }
  | { key: "amount"; ask: string; hint?: string; type: "number"; placeholder?: string; optional?: boolean }
  | { key: "category"; ask: string; hint?: string; type: "choice"; options: { value: string; label: string; icon: IconName }[]; optional?: boolean };

const steps: Step[] = [
  { key: "title", ask: "What are we recording?", hint: "A short name is fine.", type: "text", placeholder: "e.g. Clinic visit" },
  {
    key: "category",
    ask: "What kind of record is it?",
    type: "choice",
    options: [
      { value: "general", label: "General", icon: "tag" },
      { value: "idea", label: "Idea", icon: "idea" },
      { value: "issue", label: "Issue", icon: "alert" },
      { value: "feedback", label: "Feedback", icon: "ask" },
    ],
  },
  { key: "amount", ask: "Is there a number to note?", hint: "Skip this if there isn't one.", type: "number", placeholder: "0", optional: true },
  { key: "note", ask: "Anything else I should write down?", type: "textarea", placeholder: "Add a note…", optional: true },
];

const empty = { title: "", category: "general", amount: "", note: "" };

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
      <section className="flow flow-done">
        <div className="stage-art">
          <Mascot mood="cheer" size={232} />
        </div>
        <h1 className="display">Saved!</h1>
        <p className="lead">{online ? "I'm sending it now." : "It's safe on this phone. I'll send it when we're back online."}</p>
        <div className="flow-actions">
          <button
            className="btn btn-ink btn-block"
            onClick={() => {
              setForm(empty);
              setI(0);
              setDone(false);
            }}
          >
            Add another
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => navigate("/")}>
            Back home
          </button>
        </div>
      </section>
    );
  }

  return (
    <form className="flow" onSubmit={submit}>
      <PageHeader
        close={i === 0}
        onBack={() => (i === 0 ? navigate("/") : setI(i - 1))}
        right={<span className="muted small">{i + 1} of {steps.length}</span>}
      />
      <div className="progress" aria-hidden>
        {steps.map((s, n) => (
          <i key={s.key} className={n <= i ? "on" : ""} />
        ))}
      </div>

      <div className="question" key={step.key}>
        <Mascot mood={online ? "happy" : "sleepy"} size={112} />
        <div className="bubble bubble-up">
          <h2>{step.ask}</h2>
          {step.hint && <p className="muted">{step.hint}</p>}
        </div>

        {step.type === "choice" && (
          <div className="choices">
            {step.options.map((o) => (
              <button type="button" key={o.value} className={`choice tone-${o.value}${value === o.value ? " on" : ""}`} onClick={() => void next({ [step.key]: o.value })}>
                <span className="choice-icon">
                  <Icon name={o.icon} size={26} />
                </span>
                {o.label}
              </button>
            ))}
          </div>
        )}
        {step.type === "text" && <input className="big" autoFocus value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />}
        {step.type === "number" && (
          <input className="big big-num" autoFocus type="number" inputMode="decimal" step="any" value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />
        )}
        {step.type === "textarea" && <textarea className="big" autoFocus rows={4} value={value} placeholder={step.placeholder} onChange={(e) => setForm({ ...form, [step.key]: e.target.value })} />}
      </div>

      {step.type !== "choice" && (
        <div className="flow-actions">
          <button className="btn btn-ink btn-block" disabled={!canContinue}>
            {last ? "Save record" : value.trim() === "" && step.optional ? "Skip" : "Continue"}
          </button>
        </div>
      )}
    </form>
  );
}
