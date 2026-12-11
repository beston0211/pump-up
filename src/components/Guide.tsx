import type { ReactNode } from "react";
import Mascot, { type Mood } from "./Mascot";

/** Pip plus a speech bubble: the friendly hint at the top of a page. */
export default function Guide({ mood = "happy", children }: { mood?: Mood; children: ReactNode }) {
  return (
    <aside className="guide" aria-live="polite">
      <Mascot mood={mood} size={76} />
      <div className="bubble">{children}</div>
    </aside>
  );
}
