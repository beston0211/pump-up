import { useEffect, useState, type FormEvent } from "react";
import Guide from "../components/Guide";
import { saveEntry, sync, useOnline, usePending, type Entry } from "../lib/outbox";

const empty = { title: "", category: "general", amount: "", note: "" };

export default function FormPage() {
  const online = useOnline();
  const pending = usePending();
  const [form, setForm] = useState(empty);
  const [synced, setSynced] = useState<Entry[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadSynced = () =>
    fetch("/api/entries?limit=20")
      .then((r) => r.json() as Promise<{ entries: Entry[] }>)
      .then((b: { entries: Entry[] }) => setSynced(b.entries))
      .catch(() => setSynced(null)); // offline: just show pending

  useEffect(() => {
    void loadSynced();
    window.addEventListener("entries-synced", loadSynced);
    return () => window.removeEventListener("entries-synced", loadSynced);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    await saveEntry({
      title: form.title.trim(),
      category: form.category.trim() || "general",
      amount: form.amount === "" ? null : Number(form.amount),
      note: form.note.trim(),
    });
    setForm(empty);
    setMessage(online ? "Saved! Sending it now." : "Saved on this phone. I'll send it when we're back online.");
    setTimeout(() => setMessage(null), 3000);
  }

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <Guide mood={message ? "cheer" : online ? "happy" : "sleepy"}>
        {message ??
          (online
            ? "Fill this in and tap Save. I'll send it straight away."
            : "No signal? No worries. Save it here and I'll send it when we're back online.")}
      </Guide>
      <form className="card" onSubmit={(e) => void submit(e)}>
        <h2>New record</h2>
        <label className="field">
          <span>Title *</span>
          <input value={form.title} onChange={set("title")} required />
        </label>
        <div className="row gap">
          <label className="field grow">
            <span>Category</span>
            <input value={form.category} onChange={set("category")} list="categories" />
            <datalist id="categories">
              <option value="general" />
              <option value="idea" />
              <option value="issue" />
              <option value="feedback" />
            </datalist>
          </label>
          <label className="field grow">
            <span>Amount</span>
            <input type="number" inputMode="decimal" step="any" value={form.amount} onChange={set("amount")} />
          </label>
        </div>
        <label className="field">
          <span>Note</span>
          <textarea rows={2} value={form.note} onChange={set("note")} />
        </label>
        <button className="primary">Save</button>
      </form>

      {pending.length > 0 && (
        <section className="card">
          <div className="row between">
            <h3>
              Waiting to send <span className="badge badge-warn">{pending.length}</span>
            </h3>
            <button onClick={() => void sync()} disabled={!online}>
              Send now
            </button>
          </div>
          <ul className="list">
            {pending.map((e) => (
              <EntryItem key={e.id} entry={e} pending />
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h3>Sent</h3>
        {synced === null && <p className="muted small">Not available offline.</p>}
        {synced?.length === 0 && <p className="muted small">Nothing sent yet.</p>}
        <ul className="list">
          {synced?.map((e) => (
            <EntryItem key={e.id} entry={e} />
          ))}
        </ul>
      </section>
    </>
  );
}

function EntryItem({ entry, pending }: { entry: Entry; pending?: boolean }) {
  return (
    <li className="list-item">
      <div>
        <strong>{entry.title}</strong>
        <div className="muted small">
          {entry.category} · {new Date(entry.created_at).toLocaleString()}
          {entry.note ? ` · ${entry.note}` : ""}
        </div>
      </div>
      <div className="right">
        {entry.amount != null && <div>{entry.amount}</div>}
        {pending && <span className="badge badge-warn">waiting</span>}
      </div>
    </li>
  );
}
