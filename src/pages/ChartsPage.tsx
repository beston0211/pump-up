import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Chart from "../components/Chart";
import Mascot from "../components/Mascot";
import Icon from "../components/Icons";

// Each chart is the same component pointed at a different GET route.
export default function ChartsPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [hasData, setHasData] = useState<boolean | null>(null);

  useEffect(() => {
    const bump = () => setRefreshKey((k) => k + 1);
    window.addEventListener("entries-synced", bump);
    return () => window.removeEventListener("entries-synced", bump);
  }, []);
  useEffect(() => {
    fetch("/api/charts/entries?groupBy=category")
      .then((r) => r.json() as Promise<{ data?: unknown[] }>)
      .then((b) => setHasData((b.data ?? []).length > 0))
      .catch(() => setHasData(false));
  }, [refreshKey]);

  return (
    <>
      <header className="title">
        <h1 className="display">Trends</h1>
        <p className="lead">What your records are showing.</p>
      </header>

      {hasData === false && (
        <section className="empty">
          <Mascot mood="thinking" size={168} />
          <h2>Nothing to chart yet</h2>
          <p className="muted">Add a record and I'll start drawing the picture.</p>
          <Link to="/record" className="btn btn-ink">
            <Icon name="record" size={18} /> Add a record
          </Link>
        </section>
      )}

      {hasData && (
        <>
          <Chart url="/api/charts/entries?groupBy=day" type="line" title="Records per day" valueLabel="Records" refreshKey={refreshKey} />
          <Chart url="/api/charts/entries?groupBy=category" title="Records by kind" valueLabel="Records" refreshKey={refreshKey} />
          <Chart url="/api/charts/entries?groupBy=category&metric=sum" title="Total amount by kind" valueLabel="Total amount" refreshKey={refreshKey} />
        </>
      )}
    </>
  );
}
