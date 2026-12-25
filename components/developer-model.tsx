"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";
import { CharacterEyes } from "./character-eyes";
import { STANDING_TURN } from "./character-frame";
import type { CharacterControls } from "./character-controls";
import { MODEL_VERSION } from "./model-version";

const MODEL_URL = `/models/developer.glb?v=${MODEL_VERSION}`;
const FADE = .18;
const THROWN = 1.25; // when StandUp lets go of the laptop, in seconds
const BREATH = { period: 4.2, width: .006, height: .008, depth: .016 };
const TORSO_HEIGHT = 1.6; // from the waist pivot to the neck

// Meshopt decodes with the bundled module; Draco stays off because its decoder comes from a CDN.
useGLTF.preload(MODEL_URL, false, true);

// Hit-testing every triangle costs several milliseconds per pointer move or wheel tick, so simple shapes stand in for the detailed meshes.
const HIT_SHAPES = [["Hair", "Skin", "Glasses"], ["Shirt", "Collar"]];
const HIT_LIMBS: [string, string, number][] = ["L", "R"].flatMap((side): [string, string, number][] => [
  [`Shoulder${side}`, `Elbow${side}`, .36], [`Elbow${side}`, `Wrist${side}`, .27], [`Wrist${side}`, `Tip2${side}`, .2],
]);

function hitArea(geometry: THREE.BufferGeometry) {
  const area = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  area.name = "HitArea";
  area.visible = false;
  return area;
}

function simplifyHitAreas(scene: THREE.Object3D) {
  scene.updateMatrixWorld(true);
  const ignore = (node: THREE.Object3D) => node.traverse((part) => { part.raycast = () => {}; });
  HIT_SHAPES.forEach((names) => {
    const box = new THREE.Box3();
    const nodes = names.flatMap((name) => scene.getObjectByName(name) ?? []);
    nodes.forEach((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.updateMatrix();
      node.geometry.computeBoundingBox();
      box.union(node.geometry.boundingBox!.clone().applyMatrix4(node.matrix));
    });
    if (box.isEmpty()) return;
    nodes.forEach(ignore);
    const area = hitArea(new THREE.IcosahedronGeometry(1, 3));
    box.getCenter(area.position);
    box.getSize(area.scale).multiplyScalar(.53);
    nodes[0].parent?.add(area);
  });
  // The arms bend, so their shapes hang on the bones.
  HIT_LIMBS.forEach(([from, to, radius]) => {
    const start = scene.getObjectByName(from), end = scene.getObjectByName(to);
    if (!start || !end) return;
    const reach = start.worldToLocal(end.getWorldPosition(new THREE.Vector3()));
    const area = hitArea(new THREE.CapsuleGeometry(radius, reach.length(), 3, 8));
    area.position.copy(reach).multiplyScalar(.5);
    area.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), reach.normalize());
    start.add(area);
  });
  scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) ignore(node); });
}

export function DeveloperModel({ still, reducedMotion, position, scale, greet, onSelect, onGreet, onHover, furniture = true, hidden = false }: {
  still: boolean;
  reducedMotion: boolean;
  position: [number, number, number];
  scale: number;
  greet: CharacterControls;
  /** False hides the chair. */
  furniture?: boolean;
  /** Hides the body and its laptop; the chair stays. */
  hidden?: boolean;
  onSelect: () => void;
  /** Called when a mouse or pen moves onto the character. */
  onGreet: () => void;
  onHover: (active: boolean) => void;
}) {
  const asset = useGLTF(MODEL_URL, false, true);
  const scene = useMemo(() => {
    const copy = clone(asset.scene);
    simplifyHitAreas(copy);
    // Two groups the clips know nothing about: one turns the standing body, one keeps the thrown laptop on its course.
    for (const [name, child] of [["Turning", "Hips"], ["LaptopCourse", "Laptop"]]) {
      const group = new THREE.Group(), node = copy.getObjectByName(child);
      group.name = name;
      if (node) group.add(node);
      copy.add(group);
    }
    copy.getObjectByName("LaptopCourse")!.matrixAutoUpdate = false;
    return copy;
  }, [asset.scene]);
  const parts = useMemo(() => {
    const head = scene.getObjectByName("Head"), torso = scene.getObjectByName("Torso");
    const eyes = ["EyeL", "EyeR"].flatMap((name) => scene.getObjectByName(name) ?? []);
    const hips = scene.getObjectByName("Hips");
    const laptop = scene.getObjectByName("Laptop"), turning = scene.getObjectByName("Turning"), chair = scene.getObjectByName("Chair");
    if (!head || !torso || !hips || !laptop || !turning || !chair || eyes.length !== 2) throw new Error("The developer asset is missing its hips, laptop, chair, head, torso or eyes");
    return { head, torso, hips, eyes, headY: head.position.y, laptop, turning, chair };
  }, [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const wave = useRef<THREE.AnimationAction | null>(null);
  const idle = useRef<THREE.AnimationAction | null>(null);
  const body = useRef<{ standUp: THREE.AnimationAction; sitDown: THREE.AnimationAction; fetch: THREE.AnimationAction; float: THREE.AnimationAction; floatWave: THREE.AnimationAction } | null>(null);
  // The move in progress, settled when it ends or a newer move replaces it.
  const pending = useRef<((finished: boolean) => void) | null>(null);
  const settle = (finished: boolean) => { const resolve = pending.current; pending.current = null; resolve?.(finished); };
  const clock = useRef({ time: 0, tilt: 0 });
  const fetched = useRef<(() => void) | null>(null);
  /** Turns the body from the laptop to the page as it gets up; returns the head's share. */
  const face = useCallback(() => {
    const moves = body.current;
    let up = 0, glance = 0;
    // It turns to the page once the laptop has left its hands.
    if (moves?.standUp.isRunning()) up = THREE.MathUtils.smootherstep(moves.standUp.time, THROWN, moves.standUp.getClip().duration);
    else if (moves?.sitDown.isRunning()) up = 1 - THREE.MathUtils.smootherstep(moves.sitDown.time, 0, moves.sitDown.getClip().duration * .9);
    else if (moves?.float.isRunning() || moves?.floatWave.isRunning()) up = 1;
    else if (moves?.fetch.isRunning()) glance = THREE.MathUtils.smootherstep(moves.fetch.time, .05, .45) * (1 - THREE.MathUtils.smootherstep(moves.fetch.time, .7, 1.15));
    const angle = STANDING_TURN.body * up;
    parts.turning.rotation.set(0, angle, 0);
    parts.turning.position.set(-Math.sin(angle) * STANDING_TURN.axisZ, 0, (1 - Math.cos(angle)) * STANDING_TURN.axisZ);
    return STANDING_TURN.head * up - .42 * glance;
  }, [parts]);
  const inside = useRef(false);
  const leaving = useRef(0);
  useEffect(() => () => window.clearTimeout(leaving.current), []);

  useEffect(() => {
    const clip = (name: string) => THREE.AnimationClip.findByName(asset.animations, name);
    const idleClip = clip("Idle"), waveClip = clip("Wave"), standClip = clip("StandUp"), floatClip = clip("Float"), floatWaveClip = clip("FloatWave"), sitClip = clip("SitDown"), fetchClip = clip("Fetch");
    if (!idleClip || !waveClip || !standClip || !floatClip || !floatWaveClip || !sitClip || !fetchClip || !scene.getObjectByName("LaptopScreenAnchor")) {
      throw new Error("The developer asset is missing its animation or anchor contract");
    }
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) { node.castShadow = true; node.receiveShadow = true; }
      // Bounds come from the rest pose, so a raised arm could be culled at the canvas edge.
      if (node instanceof THREE.SkinnedMesh) node.frustumCulled = false;
    });
    idle.current = mixer.clipAction(idleClip).play();
    wave.current = mixer.clipAction(waveClip).setLoop(THREE.LoopOnce, 1);
    wave.current.clampWhenFinished = true;
    const once = (action: THREE.AnimationAction) => { action.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true; return action; };
    const moves = { standUp: once(mixer.clipAction(standClip)), sitDown: once(mixer.clipAction(sitClip)), fetch: once(mixer.clipAction(fetchClip)), float: mixer.clipAction(floatClip), floatWave: once(mixer.clipAction(floatWaveClip)) };
    body.current = moves;
    const finished = ({ action, direction }: { action: THREE.AnimationAction; direction: number }) => {
      if (action === wave.current) { wave.current.fadeOut(FADE); idle.current?.reset().fadeIn(FADE).play(); return; }
      if (action === moves.floatWave) { moves.floatWave.fadeOut(FADE); moves.float.reset().fadeIn(FADE).play(); return; }
      if (action === moves.fetch) { idle.current?.reset().play(); moves.fetch.stop(); const done = fetched.current; fetched.current = null; done?.(); return; }
      if (action !== moves.standUp && action !== moves.sitDown) return;
      // StandUp goes from the typing pose to the first Float frame, SitDown from there to the empty-handed seat, and both
      // can turn around, so no hand-over needs a fade. After SitDown the pose holds: the hero goes on with Fetch.
      if ((action === moves.standUp) === (direction > 0)) moves.float.reset().play();
      else if (action === moves.standUp) idle.current?.reset().play();
      if (action === moves.standUp || direction < 0) action.stop();
      settle(true);
    };
    mixer.addEventListener("finished", finished as (event: object) => void);
    return () => {
      settle(false);
      mixer.removeEventListener("finished", finished as (event: object) => void);
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose(); });
    };
  }, [asset.animations, mixer, scene]);

  useEffect(() => {
    const standing = () => Boolean(body.current?.float.isRunning() || body.current?.floatWave.isRunning());
    greet.greet = () => {
      const moves = body.current;
      if (!moves || moves.standUp.isRunning() || moves.sitDown.isRunning() || moves.fetch.isRunning()) return;
      if (standing()) {
        if (moves.floatWave.isRunning()) return;
        moves.float.fadeOut(FADE);
        moves.floatWave.reset().fadeIn(FADE).play();
        return;
      }
      if (wave.current?.isRunning()) return;
      idle.current?.fadeOut(FADE);
      wave.current?.reset().fadeIn(FADE).play();
    };
    // A move that is under way turns around where it is, so a visitor scrolling back sees it reverse, not restart.
    const move = (forward: boolean, instant = false) => new Promise<boolean>((resolve) => {
      const moves = body.current;
      if (!moves) { resolve(false); return; }
      settle(false);
      const { standUp, sitDown } = moves;
      const running = standUp.isRunning() ? standUp : sitDown.isRunning() ? sitDown : null;
      if (forward ? standing() : !standing() && !running) { resolve(true); return; }
      if (reducedMotion || instant) {
        mixer.stopAllAction();
        (forward ? moves.float : idle.current)?.reset().play();
        mixer.update(0);
        parts.head.rotation.y = face();
        resolve(true);
        return;
      }
      pending.current = resolve;
      if (running) { running.timeScale = (running === standUp) === forward ? 1 : -1; return; }
      if (forward) {
        // Whatever it did in the chair last, it gets up from the typing.
        mixer.stopAllAction();
        idle.current?.reset().play();
      }
      for (const action of [idle.current, wave.current, moves.float, moves.floatWave]) if (action?.isRunning()) action.fadeOut(FADE);
      const next = forward ? standUp : sitDown;
      next.reset();
      next.timeScale = 1;
      next.fadeIn(FADE).play();
    });
    greet.standUp = (instant) => move(true, instant);
    greet.sitDown = (instant) => move(false, instant);
    greet.fetching = () => fetched.current !== null;
    let late = 0;
    const end = () => {
      const moves = body.current, done = fetched.current;
      fetched.current = null;
      if (moves?.fetch.isRunning()) { mixer.stopAllAction(); idle.current?.reset().play(); }
      done?.();
    };
    greet.fetchLaptop = (onDone) => {
      const moves = body.current;
      window.clearTimeout(late);
      mixer.stopAllAction();
      if (!moves || still) { idle.current?.reset().play(); mixer.update(0); onDone(); return; }
      fetched.current = onDone;
      moves.fetch.reset();
      moves.fetch.timeScale = 1;
      moves.fetch.play();
      mixer.update(0);
    };
    greet.hurry = () => {
      if (!fetched.current || !body.current || body.current.fetch.timeScale > 1) return;
      body.current.fetch.timeScale = 3;
      // A hero that is covered does not draw, so its clip would never end.
      late = window.setTimeout(end, 750);
    };
    return () => { window.clearTimeout(late); end(); greet.greet = () => {}; greet.fetchLaptop = (onDone) => onDone(); greet.fetching = () => false; greet.hurry = () => {}; greet.standUp = async () => false; greet.sitDown = async () => false; };
  }, [greet, mixer, reducedMotion, still, parts, face]);

  useEffect(() => {
    parts.hips.visible = !hidden;
    parts.laptop.visible = !hidden;
    parts.chair.visible = furniture;
  }, [parts, hidden, furniture]);

  useEffect(() => {
    if (!reducedMotion) return;
    wave.current?.stop();
    idle.current?.reset().play();
    mixer.setTime(0);
    parts.torso.scale.setScalar(1);
    parts.head.position.y = parts.headY;
    parts.head.rotation.set(0, 0, 0);
  }, [reducedMotion, mixer, parts]);

  useFrame((_, delta) => {
    if (still) return;
    const step = Math.min(delta, .05);
    mixer.update(step);
    const state = clock.current;
    state.time += step;
    // Hair, glasses, face and eyes are all children of the head node, so they can only move together.
    const breath = .5 - .5 * Math.cos((state.time / BREATH.period) * Math.PI * 2);
    parts.torso.scale.set(1 + BREATH.width * breath, 1 + BREATH.height * breath, 1 + BREATH.depth * breath);
    parts.head.position.y = parts.headY + BREATH.height * TORSO_HEIGHT * breath;
    state.tilt = THREE.MathUtils.damp(state.tilt, wave.current?.isRunning() ? .055 : 0, 4, step);
    parts.head.rotation.set(Math.sin(state.time * .53) * .008, face() + Math.sin(state.time * .37) * .022, state.tilt + Math.sin(state.time * .71) * .006);
  });

  const hover = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(true);
    window.clearTimeout(leaving.current);
    const entered = !inside.current;
    inside.current = true;
    if (!entered || event.pointerType === "touch" || event.buttons !== 0) return;
    if (still || !wave.current?.isRunning()) onGreet();
  };
  // R3F leaves and enters again when the pointer crosses from one mesh to the next, so only a real pause counts as leaving.
  const leave = () => {
    onHover(false);
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => { inside.current = false; }, 120);
  };
  return <group name="DeveloperPlacement" position={position} rotation={[0, .62, 0]} scale={scale}
    onPointerEnter={hover} onPointerLeave={leave}
    onClick={(event) => { event.stopPropagation(); onSelect(); }}>
    <primitive object={scene} dispose={null} />
    <CharacterEyes still={still} eyes={parts.eyes} wink={greet} />
  </group>;
}
