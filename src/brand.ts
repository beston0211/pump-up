// One place to rename the app and its mascot. Screen colours live in src/components/Screen.tsx.
const mascotName = ""; // Not decided yet. Set it here and "Ask" becomes "Ask <name>" everywhere.

export const brand = {
  appName: "Pump Up",
  tagline: "Your field partner for healthy hearts",
  mascotName,
  /** Label for the ask feature: "Ask" until the mascot has a name. */
  ask: mascotName ? `Ask ${mascotName}` : "Ask",
};
