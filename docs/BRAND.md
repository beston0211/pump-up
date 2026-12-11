# Brand and theme

**App name:** Pip (working name; change it in `src/brand.ts`). **Live:** https://hearts.beston.one

## Pip, the mascot
A small egg-shaped companion robot with a glowing coral heart on its chest. Friendly and calm, never cold or techy.
Pip is the guide: it greets the user by name, explains each screen in one or two short sentences, and reacts to
what is happening. Artwork was generated with Sunra (Nano Banana 3). App-size images are in `src/assets/mascot/`,
full-size ones for slides in `docs/mascot/`.

| Mood | When |
|---|---|
| `happy` | Default, everything is fine |
| `thinking` | Loading, or records are waiting to send |
| `cheer` | Something just worked (saved, answer found) |
| `sleepy` | Offline. Calm, never alarming |
| `worried` | An error the user needs to act on |

Use `<Guide mood="...">text</Guide>` at the top of a page. One Guide per page. The Home hero uses `<Mascot>` directly.

## Voice
- Pip speaks in the first person, in short plain sentences. "I'll send it when we're back online."
- Reassure first, then say what to do. Offline is normal, not an error.
- No jargon, no blame. Say "record" and "send", not "entry" and "sync".

## Colour (tokens at the top of `src/styles.css`, light and dark)
| Token | Light | Use |
|---|---|---|
| `--bg` | `#f3f4fa` | Page ground, cool lilac-grey |
| `--primary` | `#14152b` ink | Main buttons, the centre + button |
| `--brand` | `#5548e0` indigo | Links, focus, charts, eyebrow text (from Pip's trim) |
| `--brand-soft` | `#e8e6ff` | Hero, active tab, icon chips |
| `--coral` | `#ff6b5c` | Pip's heart: badges and the active + button only |
| `--mint-soft` / `--peach-soft` / `--sky-soft` | pastels | Home tiles |

## Shape, type, motion
- Plus Jakarta Sans (bundled, works offline), weights 500 to 800, tight letter-spacing on headings.
- Borderless white surfaces on a tinted ground, 24px radius, soft shadows. Pill buttons, 46px minimum tap height.
- Floating glass tab bar with a raised centre "+" for the main action.
- Content rises in on page change; Pip pops in and bobs. All motion is off under "reduce motion".

## Respect
The app is for work with Aboriginal and Torres Strait Islander communities. The mascot and palette are deliberately
neutral: no borrowed cultural artwork, symbols or animals. Any cultural design should come from community co-design.
