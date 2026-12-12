import { NavLink } from "react-router-dom";

/** The insight pages live under one tab: the read-out, whether rapid testing helped, and asking the data. */
export default function InsightsSwitch() {
  return (
    <nav className="seg seg-links" aria-label="Insights">
      <NavLink to="/clinic">Clinic read-out</NavLink>
      <NavLink to="/worked">Did rapid testing help?</NavLink>
      <NavLink to="/ask">Ask the data</NavLink>
    </nav>
  );
}
