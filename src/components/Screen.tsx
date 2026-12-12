import type { ReactNode } from "react";

/** Page frame: a quiet top bar (back link on the left, a short note on the right) and the content. */
export type Tone = "green" | "yellow" | "tomato" | "sky" | "paper";

export default function Screen({ left, right, children }: { tone?: Tone; left?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="screen">
      <header className="mini">
        <span>{left}</span>
        <span>{right}</span>
      </header>
      {children}
    </div>
  );
}
