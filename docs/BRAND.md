# Brand and theme

**App name:** Pump Up. **Mascot name:** not decided yet (set `mascotName` in `src/brand.ts`; the docs call it "Pip" as a placeholder). **Live:** https://hearts.beston.one

## The idea: a poster, not an app
Built for a busy clinic and for people who don't love technology. Every screen is one flat colour, one giant
line of type, and one black bar to tap. You can read the state from across the room and in sunlight.

## Rules
1. **One job per screen.** One question, one answer, or one list. Never two.
2. **One black bar.** The main action is always the full-width black bar at the bottom (`.cta`).
   A second, quieter action sits above it as an outlined bar (`.cta-quiet`). Never more than two.
3. **Colour is the status.** The whole screen changes colour, so nobody has to read small labels.
4. **Giant words say the state.** "SAVED." "NOT DETECTED." Colour never carries meaning on its own.
5. **No tab bar.** Home is the menu. Every other screen has one way back, top left.
6. **Square, flat, hard.** No rounded cards, no gradients, no soft shadows. White blocks have a 3px ink edge.

## Screen colours (`TONES` in `src/components/Screen.tsx`)
| Tone | Hex | Means |
|---|---|---|
| `tomato` | `#ff5a3c` | Home. Also a positive result. |
| `yellow` | `#ffd60a` | Doing something: questions, waiting on the machine |
| `green` | `#19c37d` | Done, saved, not detected |
| `sky` | `#6ccbff` | Asking Pip |
| `paper` | `#f1ede6` | Reading data, tables and charts |
| ink | `#101010` | All text, the action bar, the Home menu |

Use `<Screen tone="yellow" left={...} right={...}>`. It also colours the phone's status bar.

## Type
**Archivo** (variable, bundled, works offline), one family at different widths:
- `.mega`: weight 900, width 68%, uppercase. The headline. End statements with a full stop.
- `.mega-q`: the same, smaller, for questions and long names.
- `.sub`: weight 600, normal width, sentence case. One or two short lines.
- `.mini` and `.label`: small caps with wide tracking, for the top row and section labels.

## Pip, the mascot
A small companion robot shaped like the point-of-care analyser the clinics use: a boxy white body, a screen for a face, four buttons, an arrow pad and a green light, with a glowing coral heart. It is an original character and carries no maker's logo or name. Artwork generated with Sunra (Nano Banana 3).
App-size images are in `src/assets/mascot/`, full-size ones for slides in `docs/mascot/`.
Pip stands at the bottom of the colour, just above the black bar, and reacts:

| Mood | When |
|---|---|
| `happy` | Default |
| `thinking` | Loading, waiting, or records waiting to send |
| `cheer` | Something just worked |
| `sleepy` | Offline. Calm, never alarming |
| `worried` | An error the user needs to act on |

## Voice
- Short, plain, first person. "I'm sending it now." "It's safe on this phone."
- Reassure first, then say what to do. Offline is normal, not an error.
- Say "record" and "send", not "entry" and "sync".

## Changing the record questions
Edit `steps` in `src/pages/FormPage.tsx`. Each step is one screen.

## Respect
The app is for work with Aboriginal and Torres Strait Islander communities. The mascot and palette are deliberately
neutral: no borrowed cultural artwork, symbols or animals. Any cultural design should come from community co-design.
