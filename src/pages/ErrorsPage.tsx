import { useState } from "react";
import Icon from "../components/Icon";
import Mascot from "../components/Mascot";
import { brand } from "../brand";
import raw from "../data/errors.json";

/**
 * Error logistics: every data problem we found and what we did with it. Flag, don't fix.
 * Counts per clinic only, listed A to Z. Flags are about data quality, never about how well a clinic is doing.
 */
type Kind = "duplicate" | "contradiction";
interface Issue { id: string; kind: Kind; title: string; count: number; rows: number; unit: string; communities: number; found: string; done: string; affects: string; byCommunity: Record<string, number>; records: { c: string; ids: string[]; x?: string }[] }
interface Note { id: string; title: string; text: string }
interface Place { id: string; name: string; clinic: string; regionId: string; regionLabel: string; visits: number; blue: number; red: number }
const data = raw as unknown as { issues: Issue[]; notes: Note[]; communities: Place[] };
const num = (n: number) => n.toLocaleString("en-AU");
const rowsOf = (k: Kind) => data.issues.filter((i) => i.kind === k).reduce((n, i) => n + i.rows, 0);
const blue = rowsOf("duplicate"), red = rowsOf("contradiction");
const LABEL: Record<Kind, string> = { duplicate: "Possible duplicate", contradiction: "Worth checking" };
const regionList = [...new Map(data.communities.map((p) => [p.regionId, p.regionLabel])).entries()].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));

/** A flag with its meaning in words. Hover, focus or tap it for the full explanation. */
function Flag({ kind, tip }: { kind: Kind; tip?: string }) {
  const [open, setOpen] = useState(false);
  const text = `${LABEL[kind]}.${tip ? ` ${tip}` : ""}`;
  return (
    <span className={`flag flag-${kind}${open ? " flag-open" : ""}`}>
      <button type="button" aria-label={text} aria-expanded={open} onClick={() => setOpen((v) => !v)} onBlur={() => setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        <Icon name="flag" size={18} />
        <span>{LABEL[kind]}</span>
      </button>
      {tip && <span className="flag-tip" role="tooltip">{text}</span>}
    </span>
  );
}

const placeName = new Map(data.communities.map((p) => [p.id, p.name]));

function IssueCard({ i }: { i: Issue }) {
  const [shown, setShown] = useState(20);
  return (
    <article className={`panel err-card err-${i.kind}`}>
      <header>
        <Flag kind={i.kind} tip={`${i.found} What we did: ${i.done}`} />
        <h3>{i.title}</h3>
      </header>
      <p className="err-count">
        <b>{num(i.count)}</b> {i.unit}
        {i.rows !== i.count ? ` (${num(i.rows)} rows)` : ""} · {i.communities} communities
      </p>
      <dl>
        <dt>What we found</dt>
        <dd>{i.found}</dd>
        <dt>What we did</dt>
        <dd>{i.done}</dd>
        <dt>Effect on the numbers</dt>
        <dd>{i.affects}</dd>
      </dl>
      <details className="err-records">
        <summary>Show records ({num(i.records.length)})</summary>
        <p className="muted">Record IDs only, grouped by community A to Z. No person can be identified from these.</p>
        <ul>
          {i.records.slice(0, shown).map((r) => (
            <li key={r.ids.join()}>
              <span>{placeName.get(r.c) ?? r.c}</span>
              <code>{r.ids.join(" · ")}</code>
              {r.x && <em>{r.x}</em>}
            </li>
          ))}
        </ul>
        {shown < i.records.length && (
          <button type="button" className="link" onClick={() => setShown((n) => n + 20)}>
            Show more ({num(i.records.length - shown)} left)
          </button>
        )}
      </details>
    </article>
  );
}

export default function ErrorsPage() {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [tab, setTab] = useState<"all" | "blue" | "red">("all");
  const [open, setOpen] = useState<string | null>(null);
  // A to Z under every filter. Never sorted by the number of flags.
  const rows = data.communities
    .filter((p) => !region || p.regionId === region)
    .filter((p) => !q || `${p.name} ${p.clinic}`.toLowerCase().includes(q.toLowerCase()))
    .filter((p) => tab === "all" || (tab === "blue" ? p.blue > 0 : p.red > 0));

  return (
    <div className="screen">
      <header className="top">
        <h1 className="wordmark">
          <span>
            <Icon name="heart" size={24} />
          </span>
          {brand.appName}
        </h1>
        <h1 className="page-title">Error Logistics</h1>
        <span className="pill">Strep A data to 15 Dec 2025 · register to 31 Dec 2025</span>
      </header>

      <div className="body">
        <section className="hero err-hero">
          <Mascot mood="thinking" size={120} />
          <p className="bubble">
            I found 8 possible duplicate visit pairs, 39 resent machine messages and 369 tests with a reused tube label (blue flags), plus {num(red)} records worth checking (red flags). I kept them all so a person can check.
            <small>Every problem we found in the data, and exactly what we did with it. Nothing here was deleted or changed, except 39 exact copies.</small>
          </p>
        </section>

        <div className="err-tiles">
          <div className="tile err-duplicate">
            <b>
              <Icon name="flag" size={22} /> {num(blue)}
            </b>
            <span>Blue flags: possible duplicates and reused labels</span>
          </div>
          <div className="tile err-contradiction">
            <b>
              <Icon name="flag" size={22} /> {num(red)}
            </b>
            <span>Red flags: records worth checking</span>
          </div>
          <div className="tile err-note">
            <b>
              <Icon name="alert" size={22} /> {data.notes.length}
            </b>
            <span>Other limits worked around</span>
          </div>
        </div>

        <div className="sec-head">
          <h2>Possible duplicates</h2>
        </div>
        <div className="err-grid">
          {data.issues.filter((i) => i.kind === "duplicate").map((i) => <IssueCard key={i.id} i={i} />)}
        </div>

        <div className="sec-head">
          <h2>Records worth checking</h2>
        </div>
        <div className="err-grid">
          {data.issues.filter((i) => i.kind === "contradiction").map((i) => <IssueCard key={i.id} i={i} />)}
        </div>

        <div className="sec-head">
          <h2>Other limits we worked around</h2>
        </div>
        <section className="panel err-notes">
          {data.notes.map((n) => (
            <p key={n.id}>
              <Icon name="alert" size={18} />
              <span>
                <b>{n.title}.</b> {n.text}
              </span>
            </p>
          ))}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>By clinic</h2>
            <div className="toolbar">
              <label className="search">
                <Icon name="search" size={20} />
                <input type="search" placeholder="Find a clinic" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a clinic" />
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
            <div className="seg" role="tablist">
              <button role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
                All <b>{data.communities.length}</b>
              </button>
              <button role="tab" aria-selected={tab === "blue"} onClick={() => setTab("blue")}>
                Has blue flags
              </button>
              <button role="tab" aria-selected={tab === "red"} onClick={() => setTab("red")}>
                Has red flags
              </button>
            </div>
            <p className="note err-wide">Flags are about data quality only. They don't say how well a clinic is doing. Clinics with more records have more flags, so each row also shows flags per 100 visits.</p>
          </div>
          <div className="thead err-row" aria-hidden>
            <span>Clinic</span>
            <span>Possible duplicates</span>
            <span>Worth checking</span>
          </div>
          {rows.length === 0 && <p className="empty">No clinics match.</p>}
          {rows.map((p) => (
            <div key={p.id} className="err-item">
              <button className="trow err-row" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                <span className="t-name">
                  <strong>{p.clinic}</strong>
                  <small>
                    {p.name} · {p.regionLabel}
                  </small>
                  <small>
                    {num(p.visits)} visits · {p.visits ? (((p.blue + p.red) / p.visits) * 100).toFixed(1) : "0"} flags per 100 visits
                  </small>
                </span>
                <span className="flag flag-duplicate err-n" aria-label={`${p.blue} possible duplicates`}>
                  <Icon name="flag" size={18} /> <b>{num(p.blue)}</b>
                </span>
                <span className="flag flag-contradiction err-n" aria-label={`${p.red} contradictions`}>
                  <Icon name="flag" size={18} /> <b>{num(p.red)}</b>
                </span>
              </button>
              {open === p.id && (
                <ul className="err-detail">
                  {data.issues.filter((i) => i.byCommunity[p.id]).map((i) => (
                    <li key={i.id} className={`err-${i.kind}`}>
                      <b>{num(i.byCommunity[p.id])}</b> {i.title}
                    </li>
                  ))}
                  {!data.issues.some((i) => i.byCommunity[p.id]) && <li>No flags for this clinic.</li>}
                </ul>
              )}
            </div>
          ))}
        </section>
        <p className="note">
          Clinics are listed A to Z and are never ordered by their flags. Counts only, no patient names. Synthetic data: Hack for Hearts / Interfuze (CC BY-NC 4.0). Every record is made up. Do not read as real places
          or people.
        </p>
      </div>
    </div>
  );
}
