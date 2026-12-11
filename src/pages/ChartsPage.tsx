import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Chart from "../components/Chart";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";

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

  if (hasData === false) {
    return (
      <Screen tone="paper" left={<Link to="/">← Home</Link>}>
        <div className="flood">
          <h1 className="mega">Nothing to chart.</h1>
          <p className="sub">Add a record and I'll start drawing the picture.</p>
          <div className="pip">
            <Mascot mood="thinking" size={200} />
          </div>
        </div>
        <Link to="/record" className="cta">
          Start a record <span>→</span>
        </Link>
      </Screen>
    );
  }

  return (
    <Screen tone="paper" left={<Link to="/">← Home</Link>} right="Live">
      <div className="flood flood-scroll">
        <h1 className="mega">Trends.</h1>
        {hasData && (
          <>
            <Chart url="/api/charts/entries?groupBy=day" type="line" title="Records per day" valueLabel="Records" refreshKey={refreshKey} />
            <Chart url="/api/charts/entries?groupBy=category" title="Records by kind" valueLabel="Records" refreshKey={refreshKey} />
            <Chart url="/api/charts/entries?groupBy=category&metric=sum" title="Total amount by kind" valueLabel="Total amount" refreshKey={refreshKey} />
          </>
        )}
      </div>
    </Screen>
  );
}
