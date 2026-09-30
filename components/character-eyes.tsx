"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const EYEBALL_RADII: [number, number, number] = [.213, .224, .095];
const PUPIL_RADII: [number, number, number] = [.134, .143, .027];
// Reserve the full pupil footprint and a 5% white rim, including diagonal gazes.
const GAZE_TRAVEL = 1 - Math.max(
  PUPIL_RADII[0] / EYEBALL_RADII[0],
  PUPIL_RADII[1] / EYEBALL_RADII[1],
) - .05;

export function CharacterEyes({ paused, reducedMotion }: { paused: boolean; reducedMotion: boolean }) {
  const face = useRef<THREE.Group>(null);
  const pupils = useRef<(THREE.Group | null)[]>([]);
  const cursor = useRef({ x: 0, y: 0, active: false });
  const scratch = useMemo(() => ({
    ray: new THREE.Raycaster(), pointer: new THREE.Vector2(),
    center: new THREE.Vector3(), normal: new THREE.Vector3(),
    hit: new THREE.Vector3(), plane: new THREE.Plane(),
    target: new THREE.Vector2(), current: new THREE.Vector2(),
  }), []);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cursor.current = { x: event.clientX, y: event.clientY, active: true };
    };
    const reset = () => { cursor.current.active = false; };
    const leave = (event: PointerEvent) => { if (!event.relatedTarget) reset(); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", reset);
    document.addEventListener("pointerout", leave);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);

  useFrame(({ camera, gl }, delta) => {
    if (!face.current || paused) return;
    scratch.target.set(0, 0);
    if (cursor.current.active && !reducedMotion) {
      const rect = gl.domElement.getBoundingClientRect();
      scratch.pointer.set(
        (cursor.current.x - rect.left) / Math.max(rect.width, 1) * 2 - 1,
        1 - (cursor.current.y - rect.top) / Math.max(rect.height, 1) * 2,
      );
      face.current.updateWorldMatrix(true, false);
      scratch.center.set(0, 1.36, .84).applyMatrix4(face.current.matrixWorld);
      camera.getWorldDirection(scratch.normal);
      scratch.plane.setFromNormalAndCoplanarPoint(scratch.normal, scratch.center);
      scratch.ray.setFromCamera(scratch.pointer, camera);
      if (scratch.ray.ray.intersectPlane(scratch.plane, scratch.hit)) {
        face.current.worldToLocal(scratch.hit);
        // A shared target keeps both eyes aligned, even while the model rotates.
        scratch.target.set(scratch.hit.x / 3, (scratch.hit.y - 1.36) / 2.5).clampLength(0, 1);
      }
    }
    scratch.current.lerp(scratch.target, reducedMotion ? 1 : 1 - Math.exp(-10 * Math.min(delta, .05)));
    const x = scratch.current.x * EYEBALL_RADII[0] * GAZE_TRAVEL;
    const y = scratch.current.y * EYEBALL_RADII[1] * GAZE_TRAVEL;
    // Follow the white ellipsoid's surface; the pupil radius plus travel stays inside it.
    const z = EYEBALL_RADII[2] * Math.sqrt(1 - (x / EYEBALL_RADII[0]) ** 2 - (y / EYEBALL_RADII[1]) ** 2);
    pupils.current.forEach((pupil) => pupil?.position.set(x, y, z));
  });

  // Match the authored model's 14-degree turn, beneath DeveloperPlacement.
  return <group ref={face} name="CharacterEyes" rotation={[0, THREE.MathUtils.degToRad(-14), 0]}>
    {[-1, 1].map((side, index) => <group key={side} position={[side * .39, 1.36, .84]}>
      <mesh scale={EYEBALL_RADII}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color="#ffffff" roughness={.48} />
      </mesh>
      <group ref={(node) => { pupils.current[index] = node; }} position={[0, 0, .095]}>
        <mesh scale={PUPIL_RADII}>
          <sphereGeometry args={[1, 24, 20]} />
          <meshStandardMaterial color="#050505" roughness={.4} />
        </mesh>
        <mesh position={[-.024, .029, .026]} scale={[.038, .038, .008]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>)}
  </group>;
}
