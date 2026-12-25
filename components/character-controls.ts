// Kept apart from the 3D code, so pages can hold the controls without loading three.js.

/** Filled in by CharacterEyes: closes one eye. */
export type WinkControl = { wink: (side: "L" | "R") => void };

/** Filled in by DeveloperModel. The promises resolve true when the move finishes, false when a newer move replaced it. */
export type CharacterControls = WinkControl & {
  greet: () => void;
  /** `instant` jumps to the end, for a visitor who skipped the hero. */
  standUp: (instant?: boolean) => Promise<boolean>;
  sitDown: (instant?: boolean) => Promise<boolean>;
  /** Seated with empty hands: takes a new laptop from behind the chair. Calls back when the typing goes on. */
  fetchLaptop: (onDone: () => void) => void;
  /** True while that lasts; `hurry` gets it over with. */
  fetching: () => boolean;
  hurry: () => void;
};

export const idleControls = (): CharacterControls => ({
  greet: () => {}, wink: () => {}, standUp: async () => false, sitDown: async () => false, fetchLaptop: (onDone) => onDone(), fetching: () => false, hurry: () => {},
});
