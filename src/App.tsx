import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { usePending } from "./lib/outbox";
import Icon, { type IconName } from "./components/Icons";
import Guide from "./components/Guide";
import PageHeader from "./components/PageHeader";
import HomePage from "./pages/HomePage";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";
import AskPage from "./pages/AskPage";
import FormPage from "./pages/FormPage";
import ChartsPage from "./pages/ChartsPage";

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/record", label: "Record", icon: "record" },
  { to: "/ask", label: "Ask", icon: "ask" },
  { to: "/data", label: "Data", icon: "data" },
  { to: "/trends", label: "Trends", icon: "trends" },
];

// Record and Ask are full-screen flows with their own back button, so the nav steps aside.
const IMMERSIVE = ["/record", "/ask"];

export default function App() {
  const pending = usePending().length;
  const { pathname } = useLocation();
  const immersive = IMMERSIVE.includes(pathname);

  return (
    <div className={`app${immersive ? " app-immersive" : ""}`}>
      <div className="aurora" aria-hidden />
      <main className="content" key={pathname}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/t/:table" element={<TablePage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/record" element={<FormPage />} />
          <Route path="/trends" element={<ChartsPage />} />
          <Route
            path="*"
            element={
              <>
                <PageHeader />
                <Guide mood="worried">Hmm, I can't find that page. Let's go back home.</Guide>
              </>
            }
          />
        </Routes>
      </main>

      {!immersive && (
        <nav className="nav" aria-label="Main">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === "/"} className="nav-item" aria-label={t.label}>
              <Icon name={t.icon} size={22} />
              <span>{t.label}</span>
              {t.to === "/record" && pending > 0 && <i className="dot">{pending}</i>}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
