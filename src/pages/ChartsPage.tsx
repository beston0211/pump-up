import { useEffect, useState } from "react";
import Guide from "../components/Guide";
import Chart from "../components/Chart";

// Each chart is the same component pointed at a different GET route.
export default function ChartsPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const bump = () => setRefreshKey((k) => k + 1);
    window.addEventListener("entries-synced", bump);
    return () => window.removeEventListener("entries-synced", bump);
  }, []);

  return (
    <>
      <Guide>These charts update as new records come in. Tap one to see the numbers behind it.</Guide>
      <Chart url="/api/charts/entries?groupBy=category" title="Entries by category" valueLabel="Entries" refreshKey={refreshKey} />
      <Chart
        url="/api/charts/entries?groupBy=day"
        type="line"
        title="Entries per day"
        valueLabel="Entries"
        refreshKey={refreshKey}
      />
      <Chart
        url="/api/charts/entries?groupBy=category&metric=sum"
        title="Total amount by category"
        valueLabel="Total amount"
        refreshKey={refreshKey}
      />
    </>
  );
}
