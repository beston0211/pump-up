import { Link, NavLink, Route, Routes } from "react-router-dom";
import { useOnline, usePending } from "./lib/outbox";
import { brand } from "./brand";
import Mascot from "./components/Mascot";
import Icon, { type IconName } from "./components/Icons";
import HomePage from "./pages/HomePage";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";
import AskPage from "./pages/AskPage";
import FormPage from "./pages/FormPage";
import ChartsPage from "./pages/ChartsPage";
import Guide from "./components/Guide";

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/record", label: "Record", icon: "record" },
  { to: "/data", label: "Data", icon: "data" },
  { to: "/ask", label: "Ask", icon: "ask" },
  { to: "/trends", label: "Trends", icon: "trends" },
];

export default function App() {
  const online = useOnline();
  const pending = usePending().length;

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <Mascot size={34} still mood={online ? "happy" : "sleepy"} />
          <h1>{brand.appName}</h1>
        </Link>
        <div className="status">
          {pending > 0 && (
            <span className="badge badge-warn" title="Saved on this device, waiting to send">
              {pending} to send
            </span>
          )}
          <span className={`badge ${online ? "badge-ok" : "badge-off"}`}>{online ? "Online" : "Offline"}</span>
        </div>
      </header>

      <main className="content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/t/:table" element={<TablePage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/record" element={<FormPage />} />
          <Route path="/trends" element={<ChartsPage />} />
          <Route path="*" element={<Guide mood="worried">Hmm, I can't find that page. Try one of the tabs below.</Guide>} />
        </Routes>
      </main>

      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === "/"} className="tab">
            <span className="tab-icon">
              <Icon name={t.icon} />
            </span>
            <span>{t.label}</span>
            {t.to === "/record" && pending > 0 && <span className="dot">{pending}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
