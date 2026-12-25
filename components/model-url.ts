import { MODEL_VERSION } from "./model-version";

/** Kept apart from the 3D code, so the page can preload the model without loading three.js. */
export const MODEL_URL = `/models/developer.glb?v=${MODEL_VERSION}`;
