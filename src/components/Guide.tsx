import type { ReactNode } from "react";
import Mascot, { type Mood } from "./Mascot";

/** Pip plus a speech bubble: the friendly hint at the top of a page. */
export default function Guide({ mood = "happy", children, big = false }: { mood?: Mood; children: ReactNode; big?: boolean }) {
  return (
    <aside className={`guide${big ? " guide-big" : ""}`} aria-live="polite">
      <Mascot mood={mood} size={big ? 96 : 60} />
      <div className="bubble">{children}</div>
    </aside>
  );
}
