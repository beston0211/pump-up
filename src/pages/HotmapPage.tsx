import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Globe, { type GlobePoint } from "../components/Globe";
import Icon from "../components/Icon";
import Mascot from "../components/Mascot";
import { brand } from "../brand";
import { clinics } from "../lib/clinics";
import { monthName } from "../lib/insights";
import raw from "../data/hotmap.json";

/**
 * Workload map: every community as a dot. Size is how many tasks there are to do. Colour is this community's
 * injection workload against its own usual. Counts only. Communities are never ranked or compared with each other.
 */
type Band = "busier" | "usual" | "quieter" | "nohistory";
interface Place {
  id: string; name: string; clinic: string; regionId: string; regionLabel: string; jurisdiction: string;
  lat: number; lon: number; inProgram: boolean;
  injDue: number; injNotYet: number; followOpen: number; tasks: number; work: number; usual: number; band: Band; history: number[];
}
const data = raw as unknown as { asOf: string; source: string; communities: Place[] };
const places = data.communities; // already A to Z by name
const maxTasks = Math.max(1, ...places.map((p) => p.tasks));
const radius = (tasks: number) => 5 + 15 * Math.sqrt(tasks / maxTasks);

// Every status has an icon and words, so colour never carries the meaning alone.
const BAND: Record<Band, { icon: string; label: string; tone: GlobePoint["tone"] }> = {
  busier: { icon: "▲", label: "Busier than usual", tone: "amber" },
  usual: { icon: "●", label: "About usual", tone: "ink" },
  quieter: { icon: "▼", label: "Quieter than usual", tone: "blue" },
  nohistory: { icon: "○", label: "Not enough history", tone: "hollow" },
};
const asOf = new Date(data.asOf + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
const regionList = [...new Map(places.map((p) => [p.regionId, p.regionLabel])).entries()].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));
const count = (b: Band) => places.filter((p) => p.band === b).length;
const total = places.reduce((n, p) => n + p.tasks, 0);
const num = (n: number) => n.toLocaleString("en-AU");

function Status({ band }: { band: Band }) {
  return (
    <span className={`hm-status hm-${band}`}>
      <i aria-hidden>{BAND[band].icon}</i> {BAND[band].label}
    </span>
  );
}

/** Twelve four-weekly snapshots of this community's own injection workload, with now as a dot. */
function Spark({ p }: { p: Place }) {
  const top = Math.max(1, p.work, ...p.history);
  const w = 12, gap = 4, h = 44;
  const x = (i: number) => i * (w + gap);
  return (
    <svg className="hm-spark" viewBox={`0 0 ${x(13)} ${h + 6}`} role="img" aria-label={`Injection workload over the last 12 four-week periods: ${p.history.join(", ")}. Now: ${p.work}.`}>
      {p.history.map((v, i) => {
        const bh = Math.max(2, (v / top) * h);
        return <rect key={i} x={x(i)} y={h + 3 - bh} width={w} height={bh} rx={3} fill="var(--accent)" opacity={0.55} />;
      })}
      <circle cx={x(12) + w / 2} cy={h + 3 - Math.max(2, (p.work / top) * h)} r={5} fill="var(--text)" />
    </svg>
  );
}

export default function HotmapPage() {
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [tab, setTab] = useState<Band | "all">("all");

  const points: GlobePoint[] = useMemo(() => places.map((p) => ({ id: p.id, label: p.name, lat: p.lat, lon: p.lon, tone: BAND[p.band].tone, r: radius(p.tasks) })), []);
  const picked = places.find((p) => p.id === sel) ?? null;
  const clinic = picked ? clinics.find((c) => c.id === picked.id) : undefined;
  // Data checks already worked out for the other tabs. Notes only: they never change a dot.
  const checks = clinic
    ? [
        ...clinic.quiet.map((k) => `Testing went quiet in ${monthName(k.month)} (${k.value} ${k.value === 1 ? "test" : "tests"}, usually about ${k.expected}).`),
        ...clinic.shaky.map((k) => (k.rule === "failed" ? `${k.value} of ${k.of} rapid tests failed first go in ${k.period}.` : `${k.value} of ${k.of} samples were not collected to protocol in ${k.period}.`)),
      ]
    : [];

  // The table is A to Z whatever the filter. Never sorted by a number.
  const rows = places
    .filter((p) => !region || p.regionId === region)
    .filter((p) => !q || `${p.name} ${p.clinic}`.toLowerCase().includes(q.toLowerCase()))
    .filter((p) => tab === "all" || p.band === tab);

  const busier = count("busier");
  const say =
    busier > 0
      ? `Here's the workload as of ${asOf}. ${busier} ${busier === 1 ? "community is" : "communities are"} busier than ${busier === 1 ? "its" : "their"} usual. Tap a dot to see why.`
      : `Here's the workload as of ${asOf}. ${places.length} communities, ${num(total)} tasks. ${count("usual") === places.length ? "Every community is about its usual." : "Tap a dot to see a community."}`;

  return (
    <div className="screen">
      <header className="top">
        <h1 className="wordmark">
          <span>
            <Icon name="heart" size={24} />
          </span>
          {brand.appName}
        </h1>
        <h1 className="page-title">Workload map</h1>
        <span className="pill">As of {asOf}</span>
      </header>

      <div className="body">
        <div className="dash">
          <div className="col dash-a">
            <section className="hero">
              <Mascot mood="cheer" size={140} />
              <p className="bubble">
                {say}
                <small>Where the follow-up and injection work is, and whether each community is busier or quieter than its own usual.</small>
              </p>
            </section>
          </div>

          <Globe points={points} selected={sel} onSelect={setSel} hideKey label="Map of communities, sized by workload. Drag to turn, scroll or pinch to zoom, tap a community to select it. The table below lists every community.">
            {picked ? (
              <div className="globe-card">
                <div className="t-name">
                  <strong>{picked.name}</strong>
                  <small>
                    {picked.regionLabel} · As of {asOf}
                  </small>
                </div>
                <div className="globe-nums">
                  <span className={`t-num${picked.followOpen ? " t-red" : ""}`}>
                    {picked.followOpen || "–"}
                    <small>follow-ups open</small>
                  </span>
                  <span className={`t-num${picked.injNotYet ? " t-amber" : ""}`}>
                    {picked.injNotYet || "–"}
                    <small>injections not given yet</small>
                  </span>
                  <span className="t-num t-blue">
                    {picked.injDue || "–"}
                    <small>due in 14 days</small>
                  </span>
                </div>
                <p className="hm-line">
                  Injection workload: <b>{picked.work}</b> now, usually about <b>{Math.round(picked.usual)}</b> <Status band={picked.band} />
                </p>
                <Spark p={picked} />
                {checks.map((t) => (
                  <span key={t} className="pill pill-amber hm-check">
                    <Icon name="alert" size={16} /> {t}
                  </span>
                ))}
                {clinic ? (
                  <Link to={`/c/${picked.id}`} className="btn">
                    Open clinic
                  </Link>
                ) : (
                  <p className="note">Not in the Strep A program. Injection workload only.</p>
                )}
              </div>
            ) : (
              <p className="globe-card globe-hint">Tap a community on the map.</p>
            )}
          </Globe>

          <div className="col dash-s">
            <section className="panel hm-legend">
              <h2>Size</h2>
              <div className="hm-sizes" aria-hidden>
                <i style={{ width: 12, height: 12 }} />
                <i style={{ width: 24, height: 24 }} />
                <i style={{ width: 40, height: 40 }} />
              </div>
              <p className="hm-ends">
                <span>fewer tasks</span>
                <span>more tasks</span>
              </p>
              <p className="note">Size = follow-ups + injections to do.</p>
              <h2>Colour</h2>
              <ul>
                {(["busier", "usual", "quieter", "nohistory"] as Band[]).map((b) => (
                  <li key={b}>
                    <i className={`hm-dot hm-dot-${b}`} aria-hidden /> <Status band={b} />
                  </li>
                ))}
              </ul>
              <p className="note">Quieter can mean work was missed. Check before celebrating.</p>
            </section>
            <details className="panel hm-how">
              <summary>How this works</summary>
              <p>
                <b>Size</b> is the number of tasks to do: Strep A follow-ups still open, injections due in the last four weeks that have not been given yet, and injections due in the next 14 days.
              </p>
              <p>
                <b>Colour</b> compares this community's injection workload with its own last 12 months (12 four-weekly snapshots). It is only marked busier or quieter if luck would explain the difference less than 1 time
                in 100. In this made-up dataset every community comes out about its usual. The colours are there for real data.
              </p>
              <p>
                <b>As of {asOf}.</b> The data runs to the end of 2025, but injections scheduled from early December are only in the file if they were already given. {asOf} is the last date where the next 14 days of
                injections are complete.
              </p>
              <p>Follow-ups are left out of "usual" because the data does not say when a follow-up was completed, so past weeks cannot be rebuilt fairly.</p>
              <p>A community is never compared with other communities, only with its own past.</p>
            </details>
          </div>
        </div>

        <section className="panel">
          <div className="panel-head">
            <h2>All communities</h2>
            <div className="toolbar">
              <label className="search">
                <Icon name="search" size={20} />
                <input type="search" placeholder="Find a community" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a community" />
              </label>
              <select aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
                <option value="">All regions</option>
                {regionList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="seg hm-seg" role="tablist">
              <button role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
                All <b>{places.length}</b>
              </button>
              <button role="tab" aria-selected={tab === "busier"} onClick={() => setTab("busier")}>
                Busier <b>{count("busier")}</b>
              </button>
              <button role="tab" aria-selected={tab === "quieter"} onClick={() => setTab("quieter")}>
                Quieter <b>{count("quieter")}</b>
              </button>
              <button role="tab" aria-selected={tab === "nohistory"} onClick={() => setTab("nohistory")}>
                Not enough history <b>{count("nohistory")}</b>
              </button>
            </div>
          </div>
          <div className="thead hm-row" aria-hidden>
            <span>Community</span>
            <span>Tasks</span>
            <span>Compared with its usual</span>
          </div>
          {rows.length === 0 && <p className="empty">No communities match.</p>}
          {rows.map((p) => (
            <button key={p.id} className={`trow hm-row${p.id === sel ? " hm-on" : ""}`} onClick={() => setSel(p.id)} aria-pressed={p.id === sel}>
              <span className="t-name">
                <strong>{p.name}</strong>
                <small>{p.regionLabel}</small>
              </span>
              <span className="t-num t-blue">
                {p.tasks}
                <small>tasks</small>
              </span>
              <Status band={p.band} />
            </button>
          ))}
        </section>
        <p className="note">
          Counts of tasks only, never people. Communities are listed A to Z and are never compared or ranked against each other. Synthetic data: Hack for Hearts / Interfuze (CC BY-NC 4.0). Every record is made up. Do
          not read as real places.
        </p>
      </div>
    </div>
  );
}
