import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useOnline, usePending } from "./lib/outbox";
import { brand } from "./brand";
import Mascot from "./components/Mascot";
import Icon, { type IconName } from "./components/Icons";
import Guide from "./components/Guide";
import HomePage from "./pages/HomePage";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";
import AskPage from "./pages/AskPage";
import FormPage from "./pages/FormPage";
import ChartsPage from "./pages/ChartsPage";

const left: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/data", label: "Data", icon: "data" },
];
const right: { to: string; label: string; icon: IconName }[] = [
  { to: "/ask", label: "Ask", icon: "ask" },
  { to: "/trends", label: "Trends", icon: "trends" },
];

function Tab({ to, label, icon }: { to: string; label: string; icon: IconName }) {
  return (
    <NavLink to={to} end={to === "/"} className="tab">
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </NavLink>
  );
}

export default function App() {
  const online = useOnline();
  const pending = usePending().length;
  const { pathname } = useLocation();

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-avatar">
            <Mascot size={34} still mood={online ? "happy" : "sleepy"} />
          </span>
          <span className="brand-name">{brand.appName}</span>
        </Link>
        <span className={`chip ${!online ? "chip-off" : pending > 0 ? "chip-wait" : "chip-ok"}`}>
          <i />
          {!online ? "Offline" : pending > 0 ? `${pending} to send` : "Online"}
        </span>
      </header>

      <main className="content" key={pathname}>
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
        {left.map((t) => (
          <Tab key={t.to} {...t} />
        ))}
        <NavLink to="/record" className="fab" aria-label="Add a record">
          <Icon name="record" size={26} stroke={2.5} />
          {pending > 0 && <span className="dot">{pending}</span>}
        </NavLink>
        {right.map((t) => (
          <Tab key={t.to} {...t} />
        ))}
      </nav>
    </div>
  );
}
