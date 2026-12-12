import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Papa from "papaparse";
import Screen from "../components/Screen";
import { api, type Dataset } from "../lib/api";

const BATCH_SIZE = 500;

interface Parsed {
  fileName: string;
  headers: string[];
  rows: string[][];
}

function parseCsv(file: File): Promise<Parsed> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(file, {
      skipEmptyLines: "greedy",
      complete: (result) => {
        const [headers, ...rows] = result.data;
        if (!headers || headers.length === 0) return reject(new Error("The file has no header row"));
        resolve({ fileName: file.name, headers: headers.map((h) => h.trim()), rows });
      },
      error: reject,
    });
  });
}

export default function DataPage() {
  const navigate = useNavigate();
  const [datasets, setDatasets] = useState<Dataset[] | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [name, setName] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api<{ datasets: Dataset[] }>("/api/datasets")
      .then((r) => setDatasets(r.datasets))
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    void load();
  }, []);

  async function onFile(file: File | undefined) {
    setError(null);
    setParsed(null);
    if (!file) return;
    try {
      const p = await parseCsv(file);
      setParsed(p);
      setName(file.name.replace(/\.csv$/i, ""));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function upload() {
    if (!parsed) return;
    setError(null);
    setProgress(0);
    try {
      const table = await api<{ name: string }>("/api/datasets", {
        method: "POST",
        json: { name: name || parsed.fileName, headers: parsed.headers },
      });
      for (let i = 0; i < parsed.rows.length; i += BATCH_SIZE) {
        await api(`/api/datasets/${table.name}/rows`, {
          method: "POST",
          json: { rows: parsed.rows.slice(i, i + BATCH_SIZE) },
        });
        setProgress(Math.min(parsed.rows.length, i + BATCH_SIZE) / parsed.rows.length);
      }
      setParsed(null);
      navigate(`/t/${table.name}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <Screen tone="paper" left={<Link to="/">← Calls</Link>} right={datasets ? `${datasets.length} ${datasets.length === 1 ? "table" : "tables"}` : ""}>
      <div className="flood flood-scroll">
        <h1 className="mega">Data</h1>

        <section className="card">
          <p className="label">Upload a CSV file</p>
          <input type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} disabled={progress !== null} />
          {parsed && (
            <>
              <label className="field">
                <span>Table name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <p className="muted">
                {parsed.rows.length.toLocaleString()} rows · {parsed.headers.length} columns
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {parsed.headers.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        {parsed.headers.map((_, j) => (
                          <td key={j}>{r[j]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button className="blockbtn" onClick={() => void upload()} disabled={progress !== null}>
                {progress === null ? "Load this table" : `Loading ${Math.round(progress * 100)}%`} <span>→</span>
              </button>
              {progress !== null && <progress value={progress} max={1} />}
            </>
          )}
          {error && <p className="error">{error}</p>}
        </section>

        <p className="label">Tables</p>
        {!datasets && <p className="muted">Loading…</p>}
        {datasets?.length === 0 && <p className="muted">No tables yet. Upload a file above.</p>}
        <div className="rows">
          {datasets?.map((d) => (
            <Link key={d.name} to={`/t/${d.name}`} className="li li-ink">
              <span>
                {d.label}
                <small>
                  {d.row_count.toLocaleString()} rows · {d.columns.length} columns
                </small>
              </span>
              <span>→</span>
            </Link>
          ))}
        </div>
      </div>
    </Screen>
  );
}
