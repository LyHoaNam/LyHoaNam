import * as THREE from "three";

// Boxes around the character in its own space (before the hero's placement), seated and once standing.
// Both stages project the same box, so the floating character can start exactly over the seated one.
export const SEATED_BOX = new THREE.Box3(new THREE.Vector3(-1.15, -2.95, -1), new THREE.Vector3(1.15, 1.5, 1.7));
// The floating box holds the whole standing figure through Float and FloatWave: the hair tops out near 3.56 and the
// waving left hand reaches x -2.81. scripts/verify-character.mjs checks the clips against these numbers.
export const FLOATING_BOX = new THREE.Box3(new THREE.Vector3(-2.9, -3, -1), new THREE.Vector3(1.7, 3.65, 2.75));

// Seated, the model faces the laptop on its right. Standing in the right-hand corner it turns round to face the page:
// `body` turns everything about the standing body's own axis, `head` turns the head part of the way back to the visitor.
export const STANDING_TURN = { body: -1.07, head: .63, axisZ: .95 };

/** How the hero sees the character: its camera in the character's own space, and where its canvas is on the page. */
export type CharacterView = { position: THREE.Vector3; quaternion: THREE.Quaternion; projection: THREE.Matrix4; canvas: DOMRect };

/** Turns a picture that fills `from` into the same picture seen through `to`; both are places on the page. */
export function throughRect(from: DOMRect, to: DOMRect) {
  const x = 2 * (from.x + from.width / 2 - to.x) / to.width - 1;
  const y = 1 - 2 * (from.y + from.height / 2 - to.y) / to.height;
  return new THREE.Matrix4().set(from.width / to.width, 0, 0, x, 0, from.height / to.height, 0, y, 0, 0, 1, 0, 0, 0, 0, 1);
}

// The floating canvas is larger than its box, as shares of the box, so the thrown laptop can leave to the upper right.
// app/floating.css repeats these numbers.
export const BLEED = { right: 1, top: .35 };
export const throughBleed = () => throughRect(new DOMRect(0, 0, 1, 1), new DOMRect(0, -BLEED.top, 1 + BLEED.right, 1 + BLEED.top));

const corner = new THREE.Vector3();
/** Screen rectangle of a box, in CSS pixels of `canvas` (a DOMRect of the canvas element). */
export function projectBox(box: THREE.Box3, matrix: THREE.Matrix4, camera: THREE.Camera, canvas: DOMRect) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(matrix).project(camera);
    const x = canvas.left + (corner.x + 1) / 2 * canvas.width, y = canvas.top + (1 - corner.y) / 2 * canvas.height;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return new DOMRect(left, top, right - left, bottom - top);
}
