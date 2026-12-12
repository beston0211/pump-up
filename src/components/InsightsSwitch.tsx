import { NavLink } from "react-router-dom";

/** The two insight pages live under one tab. This switches between them. */
export default function InsightsSwitch() {
  return (
    <nav className="seg seg-links" aria-label="Insights">
      <NavLink to="/clinic">Clinic read-out</NavLink>
      <NavLink to="/worked">Did rapid testing help?</NavLink>
    </nav>
  );
}
