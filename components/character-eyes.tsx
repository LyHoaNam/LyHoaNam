"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WinkControl } from "./character-controls";

const BLINK = { duration: .2, closed: .08 };
const WINK = .5;

// The ovals slide on the face; the cheek curves back, so moving outwards also moves them inwards.
const GAZE = { x: .035, y: .03, curve: .55 };

export function CharacterEyes({ still, eyes, wink }: { still: boolean; eyes: THREE.Object3D[]; wink?: WinkControl }) {
  // Animated nodes start from their authored place, so the art can move without changes here.
  // With a white, the iris moves inside it; without one, the whole oval moves.
  const rest = useMemo(() => eyes.map((eye) => {
    const pupil = eye.getObjectByName(eye.name.replace("Eye", "Pupil"));
    const moving = pupil ?? eye;
    const [x, y, curve]: number[] = pupil?.userData.gaze ?? [GAZE.x, GAZE.y, GAZE.curve];
    const lids: THREE.Mesh[] = [];
    eye.traverse((node) => { if (node instanceof THREE.Mesh && node.morphTargetDictionary?.Blink !== undefined) lids.push(node); });
    return { eye, lids, moving, x, y, curve, centre: eye.position.clone(), position: moving.position.clone(), glint: pupil ? [] : eye.children };
  }), [eyes]);
  const blink = useRef({ wait: 2.2, time: 0 });
  const winking = useRef<{ side: "L" | "R"; time: number } | null>(null);
  useEffect(() => {
    if (!wink) return;
    wink.wink = (side) => { winking.current = { side, time: 0 }; };
    return () => { wink.wink = () => {}; };
  }, [wink]);
  const cursor = useRef({ x: 0, y: 0, active: false });
  const scratch = useMemo(() => ({
    ray: new THREE.Raycaster(), pointer: new THREE.Vector2(),
    center: new THREE.Vector3(), middle: new THREE.Vector3(), normal: new THREE.Vector3(),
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
    const face = rest[0].eye.parent;
    if (!face) return;
    scratch.target.set(0, 0);
    if (cursor.current.active && !still) {
      const rect = gl.domElement.getBoundingClientRect();
      scratch.pointer.set(
        (cursor.current.x - rect.left) / Math.max(rect.width, 1) * 2 - 1,
        1 - (cursor.current.y - rect.top) / Math.max(rect.height, 1) * 2,
      );
      face.updateWorldMatrix(true, false);
      scratch.middle.addVectors(rest[0].centre, rest[1].centre).multiplyScalar(.5);
      scratch.center.copy(scratch.middle).applyMatrix4(face.matrixWorld);
      camera.getWorldDirection(scratch.normal);
      scratch.plane.setFromNormalAndCoplanarPoint(scratch.normal, scratch.center);
      scratch.ray.setFromCamera(scratch.pointer, camera);
      if (scratch.ray.ray.intersectPlane(scratch.plane, scratch.hit)) {
        face.worldToLocal(scratch.hit).sub(scratch.middle);
        // A shared target keeps both eyes aligned, even while the model rotates.
        scratch.target.set(scratch.hit.x / 3, scratch.hit.y / 2.5).clampLength(0, 1);
      }
    }
    scratch.current.lerp(scratch.target, still ? 1 : 1 - Math.exp(-10 * Math.min(delta, .05)));

    const state = blink.current;
    let closed = 0, winked = 0;
    const winkState = winking.current;
    if (winkState && !still) {
      winkState.time += Math.min(delta, .05);
      const progress = Math.min(winkState.time / WINK, 1);
      // Shut quickly, hold a moment, open slowly.
      winked = progress < .3 ? THREE.MathUtils.smoothstep(progress, 0, .22) : 1 - THREE.MathUtils.smoothstep(progress, .55, 1);
      if (progress === 1) winking.current = null;
    } else if (!still) {
      if (state.wait > 0) state.wait -= Math.min(delta, .05);
      else {
        state.time += Math.min(delta, .05);
        const progress = Math.min(state.time / BLINK.duration, 1);
        // Closing is faster than opening, as in a real blink.
        closed = progress < .4 ? THREE.MathUtils.smoothstep(progress, 0, .35) : 1 - THREE.MathUtils.smoothstep(progress, .5, 1);
        if (progress === 1) { state.time = 0; state.wait = Math.random() < .18 ? .12 : 2.4 + Math.random() * 3.4; }
      }
    }
    rest.forEach(({ eye, lids, moving, centre, position, glint, ...gaze }) => {
      const x = scratch.current.x * gaze.x;
      moving.position.set(position.x + x, position.y + scratch.current.y * gaze.y, position.z - gaze.curve * x * Math.sign(centre.x));
      const shut = winkState && eye.name.endsWith(winkState.side) ? winked : closed;
      if (lids.length) {
        lids.forEach((lid) => { if (lid.morphTargetInfluences) lid.morphTargetInfluences[lid.morphTargetDictionary!.Blink] = shut; });
        return;
      }
      eye.scale.y = THREE.MathUtils.lerp(1, BLINK.closed, shut);
      glint.forEach((node) => { node.visible = eye.scale.y > .4; });
    });
  });
  return null;
}
