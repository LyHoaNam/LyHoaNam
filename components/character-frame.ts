import * as THREE from "three";

// Boxes around the character in its own space (before the hero's placement), seated and once standing.
// Both stages project the same box, so the floating character can start exactly over the seated one.
export const SEATED_BOX = new THREE.Box3(new THREE.Vector3(-1.15, -2.95, -1), new THREE.Vector3(1.15, 1.5, 1.7));
// The floating box holds the whole standing figure through Float and FloatWave: the hair tops out near 3.56 and the
// waving left hand reaches x -2.81. scripts/verify-character.mjs checks the clips against these numbers.
export const FLOATING_BOX = new THREE.Box3(new THREE.Vector3(-2.9, -3, -1), new THREE.Vector3(1.7, 3.65, 2.75));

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
