import happy from "../assets/mascot/happy.webp";
import thinking from "../assets/mascot/thinking.webp";
import cheer from "../assets/mascot/cheer.webp";
import sleepy from "../assets/mascot/sleepy.webp";
import worried from "../assets/mascot/worried.webp";

export type Mood = "happy" | "thinking" | "sleepy" | "cheer" | "worried";

const art: Record<Mood, string> = { happy, thinking, cheer, sleepy, worried };

// Fetch every mood up front so the service worker caches them and they show when offline.
if (typeof window !== "undefined") {
  for (const src of Object.values(art)) new Image().src = src;
}

/** Pip, the app's mascot. `mood` picks the artwork (see docs/BRAND.md). */
export default function Mascot({ mood = "happy", size = 64, still = false }: { mood?: Mood; size?: number; still?: boolean }) {
  return (
    <img
      key={mood}
      className={`mascot mascot-${mood}${still ? " mascot-still" : ""}`}
      src={art[mood]}
      width={size}
      height={size}
      alt=""
      draggable={false}
    />
  );
}
