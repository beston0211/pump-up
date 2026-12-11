import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type Dataset } from "../lib/api";
import Mascot from "../components/Mascot";
import Icon from "../components/Icons";
import PageHeader from "../components/PageHeader";

interface AskResponse {
  sql: string;
  columns: string[];
  rows: Record<string, unknown>[];
  answer: string;
  provider: string;
}
type Msg = { from: "me"; text: string } | { from: "pip"; text: string; result?: AskResponse; sql?: string; failed?: boolean };

/** Chat with Pip about a table. Each question goes to POST /api/ask. */
export default function AskPage() {
  const [params, setParams] = useSearchParams();
  const [datasets, setDatasets] = useState<Dataset[] | null>(null);
  const [question, setQuestion] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const table = params.get("table") || datasets?.[0]?.name || "";
  const current = datasets?.find((d) => d.name === table);

  useEffect(() => {
    api<{ datasets: Dataset[] }>("/api/datasets")
      .then((r) => setDatasets(r.datasets))
      .catch(() => setDatasets([]));
  }, []);
  useEffect(() => {
    if (msgs.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, loading]);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || !table || loading) return;
    setQuestion("");
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setLoading(true);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ table, question: q }) });
      const body = (await res.json()) as AskResponse & { error?: string };
      setMsgs((m) => [...m, res.ok ? { from: "pip", text: body.answer, result: body } : { from: "pip", text: `I couldn't answer that one. ${body.error || res.statusText}`, sql: body.sql, failed: true }]);
    } catch (err) {
      setMsgs((m) => [...m, { from: "pip", text: `I couldn't reach the server. ${(err as Error).message}`, failed: true }]);
    } finally {
      setLoading(false);
    }
  }

  const suggestions = current ? ["How many rows are there?", `What are the most common values of ${current.columns[0]}?`, "Show me 5 example rows"] : [];
  const mood = loading ? "thinking" : msgs.at(-1)?.from === "pip" ? ((msgs.at(-1) as { failed?: boolean }).failed ? "worried" : "cheer") : "happy";

  return (
    <div className="chat">
      <PageHeader
        title="Ask Pip"
        sub={current ? `${current.row_count.toLocaleString()} rows` : undefined}
        right={
          datasets && datasets.length > 1 ? (
            <select className="mini" aria-label="Table" value={table} onChange={(e) => setParams({ table: e.target.value })}>
              {datasets.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.label}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      <div className="chat-body">
        <div className="chat-hero">
          <Mascot mood={mood} size={msgs.length ? 96 : 168} />
          {msgs.length === 0 && datasets && (
            <>
              <h1 className="display">{datasets.length ? "What would you like to know?" : "I need some data first"}</h1>
              <p className="lead">{current ? `I'm looking at “${current.label}”. Ask in your own words.` : datasets.length ? "" : "Upload a file and I can answer questions about it."}</p>
              {datasets.length === 0 && (
                <Link to="/data" className="btn btn-ink">
                  <Icon name="upload" size={18} /> Upload data
                </Link>
              )}
            </>
          )}
        </div>

        {msgs.map((m, i) =>
          m.from === "me" ? (
            <div key={i} className="msg msg-me">
              {m.text}
            </div>
          ) : (
            <div key={i} className="msg msg-pip">
              <p>{m.text}</p>
              {m.result && m.result.rows.length > 0 && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {m.result.columns.map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {m.result.rows.slice(0, 50).map((r, n) => (
                        <tr key={n}>
                          {m.result!.columns.map((c) => (
                            <td key={c}>{r[c] == null ? "" : String(r[c])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(m.result?.sql || m.sql) && (
                <details>
                  <summary className="muted small">How I worked it out</summary>
                  <pre className="code">{m.result?.sql ?? m.sql}</pre>
                </details>
              )}
            </div>
          ),
        )}
        {loading && (
          <div className="msg msg-pip typing" aria-label="Pip is thinking">
            <i />
            <i />
            <i />
          </div>
        )}
        <div ref={end} />
      </div>

      {current && (
        <div className="composer">
          {msgs.length === 0 && (
            <div className="chips">
              {suggestions.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => void ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            className="composer-bar"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask anything…" aria-label="Your question" />
            <button className="round round-ink" aria-label="Send" disabled={loading || !question.trim()}>
              <Icon name="send" size={20} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
