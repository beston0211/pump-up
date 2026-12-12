import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type Dataset } from "../lib/api";
import Screen from "../components/Screen";
import InsightsSwitch from "../components/InsightsSwitch";
import Mascot from "../components/Mascot";

interface AskResponse {
  sql: string;
  columns: string[];
  rows: Record<string, unknown>[];
  answer: string;
  provider: string;
}
type Msg = { from: "me"; text: string } | { from: "pip"; text: string; result?: AskResponse; sql?: string; failed?: boolean };

/** Chat with the mascot about a table. Each question goes to POST /api/ask. */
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

  const suggestions = !current
    ? []
    : current.columns.includes("final_result")
      ? ["How many tests found Strep A in 2025?", "How long does a rapid test result take, compared with lab culture?", "How many people with Strep A had no treatment?"]
      : ["How many rows are there?", `Most common ${current.columns[0]}?`, "Show me 5 example rows"];
  const lastPip = msgs.at(-1)?.from === "pip" ? (msgs.at(-1) as { failed?: boolean }) : null;
  const mood = loading ? "thinking" : lastPip ? (lastPip.failed ? "worried" : "cheer") : "thinking";

  const right =
    datasets && datasets.length > 1 ? (
      <select aria-label="Table" value={table} onChange={(e) => setParams({ table: e.target.value })}>
        {datasets.map((d) => (
          <option key={d.name} value={d.name}>
            {d.label}
          </option>
        ))}
      </select>
    ) : (
      current?.label
    );

  if (datasets && datasets.length === 0) {
    return (
      <Screen tone="sky">
        <div className="flood">
          <InsightsSwitch />
          <h1 className="mega">No data yet</h1>
          <p className="sub">Give me a file and I can answer questions about it.</p>
          <Link to="/data" className="btn-link">
            Upload data <span>→</span>
          </Link>
          <div className="pip">
            <Mascot mood="thinking" size={200} />
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen tone="sky" right={right}>
      <div className="flood">
        <InsightsSwitch />
        {msgs.length === 0 ? (
          <>
            <h1 className="mega">Ask the data</h1>
            <p className="sub">{current ? `I'm looking at “${current.label}”. Ask in your own words, or tap one.` : " "}</p>
            <div className="opts">
              {suggestions.map((s) => (
                <button key={s} type="button" className="opt" onClick={() => void ask(s)}>
                  {s} <span>→</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="thread">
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
                      <summary>How I worked it out</summary>
                      <pre className="code">{m.result?.sql ?? m.sql}</pre>
                    </details>
                  )}
                </div>
              ),
            )}
            {loading && (
              <div className="msg msg-pip typing" aria-label="Thinking">
                <i />
                <i />
                <i />
              </div>
            )}
            <div ref={end} />
          </div>
        )}
        <div className="pip">
          <Mascot mood={mood} size={msgs.length ? 110 : 170} />
        </div>
      </div>

      <form
        className="cta cta-input"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Type a question" aria-label="Your question" />
        <button aria-label="Send" disabled={loading || !question.trim()}>
          →
        </button>
      </form>
    </Screen>
  );
}
