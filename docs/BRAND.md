# Brand and theme

**App name:** Pip (working name; change it in `src/brand.ts`). **Live:** https://hearts.beston.one

## Pip, the mascot
A small heart with a face (`src/components/Mascot.tsx`, pure SVG). Pip is the guide: it greets the user by name,
explains each screen in one or two short sentences, and reacts to what is happening.

| Mood | When |
|---|---|
| `happy` | Default, everything is fine |
| `thinking` | Loading, or records are waiting to send |
| `cheer` | Something just worked (saved, answer found) |
| `sleepy` | Offline. Calm, never alarming |
| `worried` | An error the user needs to act on |

Use `<Guide mood="...">text</Guide>` at the top of a page. One Guide per page.

## Voice
- Pip speaks in the first person, in short plain sentences. "I'll send it when we're back online."
- Reassure first, then say what to do. Offline is normal, not an error.
- No jargon, no blame. Say "record" and "send", not "entry" and "sync".

## Colour (tokens at the top of `src/styles.css`, light and dark)
| Token | Light | Use |
|---|---|---|
| `--bg` | `#fbf5ec` cream | Page ground |
| `--primary` | `#c4412c` heart coral | Main action, active tab |
| `--teal` | `#1f7a72` | Data, charts, "online / all good" |
| `--gold` | `#e5a93b` | Waiting to send, sparkles |
| `--surface-warm` | `#fdeee6` | Pip's speech bubble |
| `--text` | `#2b1d1a` | Text |

Red is for actions and Pip only. Data and "good" states are teal, so a chart never looks like an alarm.

## Type and shape
Nunito (bundled, works offline), weights 600 to 900. Rounded: 18px cards, pill buttons, 46px minimum tap height.

## Respect
The app is for work with Aboriginal and Torres Strait Islander communities. The mascot and palette are deliberately
neutral: no borrowed cultural artwork, symbols or animals. Any cultural design should come from community co-design.
