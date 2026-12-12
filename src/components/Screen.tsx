import type { ReactNode } from "react";

/** Page frame. Page controls (back, filters) show only when a page has some. */
export type Tone = "green" | "yellow" | "tomato" | "sky" | "paper";

export default function Screen({ left, right, children }: { tone?: Tone; left?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="screen">
      {(left || right) && (
        <header className="mini">
          <span>{left}</span>
          <span>{right}</span>
        </header>
      )}
      {children}
    </div>
  );
}
