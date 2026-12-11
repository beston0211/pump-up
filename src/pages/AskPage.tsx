import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import Guide from "../components/Guide";
import { api, type Dataset } from "../lib/api";

interface AskResponse {
  sql: string;
  columns: string[];
  rows: Record<string, unknown>[];
  answer: string;
  provider: string;
}

export default function AskPage() {
  const [params, setParams] = useSearchParams();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResponse | null>(null);
  const [error, setError] = useState<{ message: string; sql?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const table = params.get("table") || datasets[0]?.name || "";
  const current = datasets.find((d) => d.name === table);

  useEffect(() => {
    api<{ datasets: Dataset[] }>("/api/datasets").then((r) => setDatasets(r.datasets));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || !table) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ table, question }),
      });
      const body = (await res.json()) as AskResponse & { error?: string };
      if (!res.ok) setError({ message: body.error || res.statusText, sql: body.sql });
      else setResult(body);
    } catch (err) {
      setError({ message: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  if (datasets.length === 0) {
    return (
      <Guide mood="thinking">I need some data before I can answer questions. Upload a CSV on the Data tab first.</Guide>
    );
  }

  return (
    <>
      <Guide mood={loading ? "thinking" : error ? "worried" : result ? "cheer" : "happy"}>
        {loading
          ? "Let me look through the data…"
          : error
            ? "I couldn't answer that one. Try asking it a different way."
            : result
              ? "Here's what I found. Tap SQL if you want to check my working."
              : "Ask me anything about a table, in your own words."}
      </Guide>
      <form className="card" onSubmit={(e) => void submit(e)}>
        <h2>Ask the data</h2>
        <label className="field">
          <span>Table</span>
          <select value={table} onChange={(e) => setParams({ table: e.target.value })}>
            {datasets.map((d) => (
              <option key={d.name} value={d.name}>
                {d.label} ({d.row_count} rows)
              </option>
            ))}
          </select>
        </label>
        {current && <p className="muted small">Columns: {current.columns.join(", ")}</p>}
        <label className="field">
          <span>Question</span>
          <textarea
            rows={3}
            placeholder="e.g. Which 5 values of the first column appear most often?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <button className="primary" disabled={loading || !question.trim()}>
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>

      {error && (
        <section className="card">
          <p className="error">{error.message}</p>
          {error.sql && <pre className="code">{error.sql}</pre>}
        </section>
      )}

      {result && (
        <section className="card">
          <h3>Answer</h3>
          <p className="answer">{result.answer}</p>
          <details>
            <summary className="muted small">SQL ({result.provider})</summary>
            <pre className="code">{result.sql}</pre>
          </details>
          <p className="muted small">{result.rows.length} rows</p>
          {result.rows.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {result.columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r, i) => (
                    <tr key={i}>
                      {result.columns.map((c) => (
                        <td key={c}>{r[c] == null ? "" : String(r[c])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
