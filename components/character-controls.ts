// Kept apart from the 3D code, so pages can hold the controls without loading three.js.

/** Filled in by CharacterEyes: closes one eye. */
export type WinkControl = { wink: (side: "L" | "R") => void };

/** Filled in by DeveloperModel. The promises resolve true when the move finishes, false when a newer move replaced it. */
export type CharacterControls = WinkControl & {
  greet: () => void;
  /** `instant` jumps to the end, for a visitor who skipped the hero. */
  standUp: (instant?: boolean) => Promise<boolean>;
  sitDown: (instant?: boolean) => Promise<boolean>;
};

export const idleControls = (): CharacterControls => ({
  greet: () => {}, wink: () => {}, standUp: async () => false, sitDown: async () => false,
});
