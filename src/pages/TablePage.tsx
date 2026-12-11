import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import Chart from "../components/Chart";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icons";

interface RowsResponse {
  table: string;
  label: string;
  columns: string[];
  rows: Record<string, string | null>[];
  total: number;
  page: number;
  pageSize: number;
}

const PAGE_SIZE = 25;

export default function TablePage() {
  const { table = "" } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RowsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState("");

  // Debounce typing so we don't query on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams({ q: query, page: String(page), pageSize: String(PAGE_SIZE) });
    api<RowsResponse>(`/api/datasets/${table}/rows?${params}`)
      .then((r) => {
        setData(r);
        setError(null);
        setGroupBy((g) => g || r.columns[0] || "");
      })
      .catch((e: Error) => setError(e.message));
  }, [table, query, page]);

  async function remove() {
    if (!confirm(`Delete table ${table}? This cannot be undone.`)) return;
    await api(`/api/datasets/${table}`, { method: "DELETE" });
    navigate("/data");
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title={data?.label ?? table}
        sub={data ? `${data.total.toLocaleString()} rows` : undefined}
        onBack={() => navigate("/data")}
        right={
          <Link to={`/ask?table=${table}`} className="round round-ink" aria-label="Ask about this table">
            <Icon name="ask" size={20} />
          </Link>
        }
      />

      <section className="card">
        <input
          type="search"
          placeholder="Search all columns…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        {data && (
          <>
            <p className="muted small">
              {data.total.toLocaleString()} {query ? "matching " : ""}rows
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {data.columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={String(r._id)}>
                      {data.columns.map((c) => (
                        <td key={c}>{r[c]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row between pager">
              <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
                Prev
              </button>
              <span className="muted small">
                Page {page} of {pages}
              </span>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= pages}>
                Next
              </button>
            </div>
          </>
        )}
      </section>

      {data && groupBy && (
        <>
          <label className="field">
            <span>Chart: rows per value of</span>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
              {data.columns.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <Chart
            url={`/api/charts/datasets/${table}?groupBy=${encodeURIComponent(groupBy)}`}
            title={`Top values of ${groupBy}`}
            valueLabel="Rows"
          />
        </>
      )}

      <button className="danger" onClick={() => void remove()}>
        Delete table
      </button>
    </>
  );
}
