// Where the character is while the visitor scrolls: at the laptop, on its way out, floating in the corner, or on its way back.
// Pure, so it can be tested on its own (scripts/float-phase.test.mjs).

export type FloatPhase = "seated" | "leaving" | "floating" | "returning";

export type FloatInput = {
  /** The character is being lost from view in the hero. */
  lost: boolean;
  /** The page is at its very top. */
  atTop: boolean;
  reducedMotion: boolean;
  /** The visitor skipped the hero in one move (a link, or loading at a section). */
  jumped: boolean;
  /** Not used for the phase: the stage hides itself. Listed so callers pass one complete state. */
  drawerOpen: boolean;
};

/** Pixels between the point where the character leaves and the point where it comes back, so it does not flicker at the edge. */
export const FLOAT_MARGIN = 48;

export function nextPhase(phase: FloatPhase, { lost, atTop, reducedMotion, jumped }: FloatInput): FloatPhase {
  const away = lost && !atTop;
  if (phase === "seated") return away ? (jumped || reducedMotion ? "floating" : "leaving") : "seated";
  if (away) return phase === "returning" ? "leaving" : phase;
  if (reducedMotion) return "seated";
  return "returning";
}

/** Where a move that has played to its end leaves the character. */
export function settled(phase: FloatPhase): FloatPhase {
  if (phase === "leaving") return "floating";
  if (phase === "returning") return "seated";
  return phase;
}
