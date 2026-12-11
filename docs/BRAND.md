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

## Design principles (from studying Duolingo, Finch and top health-companion apps)
1. **Pip is the star.** On Home, Record and Ask, Pip is large and centred. Chrome stays quiet around it.
2. **Conversation, not forms.** Pip asks one question per screen (`steps` in `src/pages/FormPage.tsx`).
   Ask is a chat. Choices are big coloured tiles; one tap moves on.
3. **One clear action per screen.** A single ink-black button at the bottom. Record and Ask are full-screen
   flows with a back button; the floating nav hides there.
4. **Colour means something.** The interface is near-white and ink. Colour is kept for categories,
   status (green sent, amber waiting) and Pip's coral heart.

## Colour (tokens at the top of `src/styles.css`, light by default)
| Token | Light | Use |
|---|---|---|
| `--bg` / `--surface` / `--panel` | `#f5f5f8` / `#fff` / `#f0f0f5` | Ground, cards, inset fields |
| `--ink` | `#111118` | Main buttons, active nav item, my chat bubbles |
| `--brand` | `#5b4fe9` indigo | Links, charts, counts (from Pip's trim) |
| `--coral` | `#ff6b5c` | Pip's heart: badges and "today" count only |
| `--glow-a` / `--glow-b` | lilac / peach | The soft glow behind Pip at the top of every screen |
| `.tone-*` | indigo, amber, red, green | Record categories |

## Type, shape, motion
- **Plus Jakarta Sans** throughout (bundled, works offline). What Pip says and big numbers use weight 800 with tight tracking (`.display`, `.stat`).
- Light mode is the default on every phone. A dark palette exists but is opt-in (`data-theme="dark"` on `<html>`).
- White cards with a hairline edge, 28px radius. Pill buttons, 46px minimum tap size.
- Floating glass nav of round icons; the active one opens to show its name.
- Content rises in on page change; Pip pops in and floats. All motion is off under "reduce motion".

## Respect
The app is for work with Aboriginal and Torres Strait Islander communities. The mascot and palette are deliberately
neutral: no borrowed cultural artwork, symbols or animals. Any cultural design should come from community co-design.
