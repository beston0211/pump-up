import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface ChartPoint {
  label: string;
  value: number;
}

interface ChartProps {
  /** Any GET route that returns { data: [{ label, value }] } */
  url: string;
  type?: "bar" | "line";
  title?: string;
  /** Name for the value in the tooltip and table, e.g. "Rows" or "Total amount". */
  valueLabel?: string;
  height?: number;
  /** Change this to force a refetch (e.g. after new data is synced). */
  refreshKey?: unknown;
}

/**
 * Reusable chart: fetches a { label, value } series from a GET route and draws it.
 * Single series, so one color and no legend; a table view is one tap away.
 */
export default function Chart({ url, type = "bar", title, valueLabel = "Value", height = 240, refreshKey }: ChartProps) {
  const [data, setData] = useState<ChartPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    fetch(url)
      .then(async (res) => {
        const body = (await res.json()) as { data?: ChartPoint[]; error?: string };
        if (!res.ok) throw new Error(body.error || res.statusText);
        if (!cancelled) setData((body.data ?? []).map((d) => ({ label: String(d.label), value: Number(d.value) })));
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [url, refreshKey]);

  const axis = { stroke: "var(--text-secondary)", fontSize: 12, tickLine: false, axisLine: false };
  const tooltip = (
    <Tooltip
      cursor={{ fill: "var(--hover)", stroke: "var(--border)" }}
      contentStyle={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        color: "var(--text)",
        fontSize: 13,
      }}
      formatter={(v) => [Number(v).toLocaleString(), valueLabel]}
    />
  );

  return (
    <section className="card chart">
      <div className="row between">
        {title && <h3>{title}</h3>}
        {data && data.length > 0 && (
          <button className="link" onClick={() => setShowTable((s) => !s)}>
            {showTable ? "Chart" : "Table"}
          </button>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {!error && !data && <p className="muted">Loading…</p>}
      {data && data.length === 0 && <p className="muted">No data yet.</p>}

      {data && data.length > 0 && showTable && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Label</th>
                <th className="num">{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.label}>
                  <td>{d.label}</td>
                  <td className="num">{d.value.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.length > 0 && !showTable && (
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer>
            {type === "line" ? (
              <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="label" {...axis} minTickGap={16} />
                <YAxis {...axis} allowDecimals={false} width={48} />
                {tooltip}
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="var(--series-1)"
                  strokeWidth={2}
                  dot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: "var(--series-1)" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
                <YAxis {...axis} allowDecimals={false} width={48} />
                {tooltip}
                <Bar dataKey="value" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
