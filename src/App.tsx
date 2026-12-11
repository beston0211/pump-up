import { NavLink, Route, Routes } from "react-router-dom";
import { useOnline, usePending } from "./lib/outbox";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";
import AskPage from "./pages/AskPage";
import FormPage from "./pages/FormPage";
import ChartsPage from "./pages/ChartsPage";

const tabs = [
  { to: "/", label: "Data", icon: "▤" },
  { to: "/ask", label: "Ask", icon: "?" },
  { to: "/form", label: "Form", icon: "✎" },
  { to: "/charts", label: "Charts", icon: "▥" },
];

export default function App() {
  const online = useOnline();
  const pending = usePending().length;

  return (
    <div className="app">
      <header className="topbar">
        <h1>Hackathon Starter</h1>
        <div className="status">
          {pending > 0 && (
            <span className="badge badge-warn" title="Saved on this device, waiting to sync">
              {pending} pending
            </span>
          )}
          <span className={`badge ${online ? "badge-ok" : "badge-off"}`}>{online ? "Online" : "Offline"}</span>
        </div>
      </header>

      <main className="content">
        <Routes>
          <Route path="/" element={<DataPage />} />
          <Route path="/t/:table" element={<TablePage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/form" element={<FormPage />} />
          <Route path="/charts" element={<ChartsPage />} />
          <Route path="*" element={<p className="muted">Page not found.</p>} />
        </Routes>
      </main>

      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === "/"} className="tab">
            <span className="tab-icon" aria-hidden>
              {t.icon}
            </span>
            <span>{t.label}</span>
            {t.to === "/form" && pending > 0 && <span className="dot">{pending}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
