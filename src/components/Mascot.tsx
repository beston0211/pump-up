export type Mood = "happy" | "thinking" | "sleepy" | "cheer" | "worried";

/**
 * Pip, the app's mascot: a small heart with a face. Pure SVG, so it works offline and
 * scales to any size. `mood` changes the face; colours come from the theme tokens.
 */
export default function Mascot({ mood = "happy", size = 64, still = false }: { mood?: Mood; size?: number; still?: boolean }) {
  const ink = "var(--mascot-ink)";
  return (
    <svg
      className={`mascot mascot-${mood}${still ? " mascot-still" : ""}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Pip the heart, ${mood}`}
    >
      <ellipse cx="60" cy="110" rx="26" ry="4" fill="var(--mascot-shadow)" />
      <g className="mascot-body">
        <path
          d="M60 102C22 78 8 52 22 33c12-16 31-13 38 3 7-16 26-19 38-3 14 19 0 45-38 69z"
          fill="var(--mascot)"
        />
        <path d="M28 44c3-8 10-12 17-11" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".45" />
        <ellipse cx="37" cy="68" rx="7" ry="4.5" fill="var(--mascot-cheek)" />
        <ellipse cx="83" cy="68" rx="7" ry="4.5" fill="var(--mascot-cheek)" />

        {/* Eyes */}
        {mood === "sleepy" ? (
          <g fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round">
            <path d="M41 58q5 4 10 0M69 58q5 4 10 0" />
          </g>
        ) : mood === "cheer" ? (
          <g fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M41 59l5-5 5 5M69 59l5-5 5 5" />
          </g>
        ) : (
          <g className="mascot-eyes">
            <circle cx={mood === "thinking" ? 48 : 46} cy={mood === "thinking" ? 54 : 57} r="5" fill={ink} />
            <circle cx={mood === "thinking" ? 76 : 74} cy={mood === "thinking" ? 54 : 57} r="5" fill={ink} />
            <circle cx={mood === "thinking" ? 49.5 : 47.5} cy={mood === "thinking" ? 52.5 : 55.5} r="1.6" fill="#fff" />
            <circle cx={mood === "thinking" ? 77.5 : 75.5} cy={mood === "thinking" ? 52.5 : 55.5} r="1.6" fill="#fff" />
          </g>
        )}
        {mood === "worried" && (
          <g fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round">
            <path d="M40 48l9 3M80 48l-9 3" />
          </g>
        )}

        {/* Mouth */}
        {mood === "happy" && <path d="M52 68q8 8 16 0" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />}
        {mood === "cheer" && <path d="M51 67q9 13 18 0z" fill={ink} />}
        {mood === "thinking" && <path d="M55 71h10" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />}
        {mood === "sleepy" && <ellipse cx="60" cy="71" rx="3.5" ry="4" fill={ink} />}
        {mood === "worried" && <path d="M53 73q7-6 14 0" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />}
      </g>

      {/* Extras */}
      {mood === "cheer" && (
        <g fill="var(--gold)" className="mascot-spark">
          <path d="M104 22l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" />
          <path d="M14 16l1.8 4.2L20 22l-4.2 1.8L14 28l-1.8-4.2L8 22l4.2-1.8z" />
        </g>
      )}
      {mood === "sleepy" && (
        <g fill="var(--text-secondary)" fontFamily="inherit" fontWeight="800" className="mascot-zzz">
          <text x="92" y="30" fontSize="16">z</text>
          <text x="103" y="18" fontSize="11">z</text>
        </g>
      )}
      {mood === "thinking" && (
        <g fill="var(--text-secondary)" className="mascot-dots">
          <circle cx="96" cy="26" r="3" />
          <circle cx="105" cy="16" r="4" />
        </g>
      )}
    </svg>
  );
}
