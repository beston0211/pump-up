import type { ReactNode } from "react";
import Mascot, { type Mood } from "./Mascot";

/** Pip plus a speech bubble: the friendly hint at the top of a page. */
export default function Guide({ mood = "happy", children, size = 72 }: { mood?: Mood; children: ReactNode; size?: number }) {
  return (
    <aside className="guide" aria-live="polite">
      <Mascot mood={mood} size={size} />
      <div className="bubble">{children}</div>
    </aside>
  );
}
