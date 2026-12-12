import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Icon from "./components/Icon";
import { brand } from "./brand";
import ClinicsPage from "./pages/ClinicsPage";
import ClinicCallPage from "./pages/ClinicCallPage";
import ClinicPage from "./pages/ClinicPage";
import WorkedPage from "./pages/WorkedPage";
import HotmapPage from "./pages/HotmapPage";
import MachinesPage from "./pages/MachinesPage";
import ErrorsPage from "./pages/ErrorsPage";
import AskPage from "./pages/AskPage";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";

const tabs = [
  { to: "/", label: "Calls", icon: "phone", color: "#22a55b" },
  { to: "/hotmap", label: "Heatmap", icon: "pin", color: "#25303d" },
  { to: "/clinic", label: "Insights", icon: "bars", color: "#2a75f3" },
  { to: "/machines", label: "Machines", icon: "pulse", color: "#f5a50c" },
  { to: "/errors", label: "Error Logistics", icon: "flag", color: "#2a75f3" },
];

export default function App() {
  const { pathname } = useLocation();
  const showTabs = !pathname.startsWith("/c/") && !pathname.startsWith("/t/");
  return (
    <div className={`app${showTabs ? " has-tabs" : ""}`} key={pathname}>
      <Routes>
        <Route path="/" element={<ClinicsPage />} />
        <Route path="/c/:id" element={<ClinicCallPage />} />
        <Route path="/clinic" element={<ClinicPage />} />
        <Route path="/worked" element={<WorkedPage />} />
        <Route path="/hotmap" element={<HotmapPage />} />
        <Route path="/machines" element={<MachinesPage />} />
        <Route path="/errors" element={<ErrorsPage />} />
        <Route path="/ask" element={<AskPage />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/t/:table" element={<TablePage />} />
        <Route path="*" element={<p className="empty">Page not found.</p>} />
      </Routes>
      {/* Bottom tabs on a phone, a sidebar on a wide screen (where it always shows). */}
      <nav className={`tabs${showTabs ? "" : " tabs-m-hide"}`} aria-label="Main">
        <div className="tabs-brand">
          <span>
            <Icon name="heart" size={26} />
          </span>
          {brand.appName}
        </div>
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === "/"} className={({ isActive }) => (isActive || (t.to === "/" && pathname.startsWith("/c/")) || (t.to === "/clinic" && (pathname.startsWith("/worked") || pathname.startsWith("/ask") || pathname.startsWith("/data"))) ? "active" : "")}>
            <span style={{ color: t.color }}>
              <Icon name={t.icon} size={26} />
            </span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
