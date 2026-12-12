import { Link, NavLink } from "react-router-dom";
import { brand } from "../brand";
import { useEffect, type ReactNode } from "react";

/** One flat colour per screen. The colour says what kind of moment this is. */
export const TONES = {
  tomato: "#ff5a3c", // home, and a positive result
  yellow: "#ffd60a", // doing something: questions, waiting
  green: "#19c37d", // done, saved, all clear
  sky: "#6ccbff", // asking Pip
  paper: "#f1ede6", // reading data and charts
} as const;
export type Tone = keyof typeof TONES;

export default function Screen({ tone, left, right, children }: { tone: Tone; left?: ReactNode; right?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    // Paint the page and the phone's status bar the same colour as the screen.
    document.body.style.background = TONES[tone];
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", TONES[tone]);
  }, [tone]);

  return (
    <div className={`screen tone-${tone}`}>
      <header className="topnav">
        <Link to="/">{brand.appName}</Link>
        <nav aria-label="Main">
          <NavLink to="/run">Today's run</NavLink>
          <NavLink to="/clinic">Clinic read-out</NavLink>
          <NavLink to="/worked">Did it work?</NavLink>
          <NavLink to="/ask">{brand.ask} the data</NavLink>
          <NavLink to="/data">Data</NavLink>
        </nav>
      </header>
      {/* Page controls (back, filters), only when a page has some. */}
      {(left || right) && (
        <div className="mini">
          <span>{left}</span>
          <span>{right}</span>
        </div>
      )}
      {children}
    </div>
  );
}
