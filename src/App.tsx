import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Screen from "./components/Screen";
import Mascot from "./components/Mascot";
import HomePage from "./pages/HomePage";
import DataPage from "./pages/DataPage";
import TablePage from "./pages/TablePage";
import AskPage from "./pages/AskPage";
import FormPage from "./pages/FormPage";
import ChartsPage from "./pages/ChartsPage";
import ClinicPage from "./pages/ClinicPage";
import WorkedPage from "./pages/WorkedPage";

// No tab bar: Home is the menu, and every other screen has one way back.
export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    const scale = () => document.documentElement.style.setProperty("--zoom", String(Math.max(1, document.documentElement.clientWidth / 720)));
    scale();
    window.addEventListener("resize", scale);
    return () => window.removeEventListener("resize", scale);
  }, []);
  return (
    <div className="app" key={pathname}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/clinic" element={<ClinicPage />} />
        <Route path="/worked" element={<WorkedPage />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/t/:table" element={<TablePage />} />
        <Route path="/ask" element={<AskPage />} />
        <Route path="/record" element={<FormPage />} />
        <Route path="/trends" element={<ChartsPage />} />
        <Route
          path="*"
          element={
            <Screen tone="paper" left={<Link to="/">← Home</Link>}>
              <div className="flood">
                <h1 className="mega">Lost.</h1>
                <p className="sub">I can't find that page.</p>
                <div className="pip">
                  <Mascot mood="worried" size={170} />
                </div>
              </div>
              <Link to="/" className="cta">
                Back home <span>→</span>
              </Link>
            </Screen>
          }
        />
      </Routes>
    </div>
  );
}
