"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";
import { CharacterEyes } from "./character-eyes";

const MODEL_URL = "/models/developer.glb";
const FADE = .18;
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

export function DeveloperModel({ still, reducedMotion, position, scale, greet, onSelect, onGreet, onHover }: {
  still: boolean;
  reducedMotion: boolean;
  position: [number, number, number];
  scale: number;
  greet: { greet: () => void };
  onSelect: () => void;
  /** Called when a mouse or pen moves onto the character. */
  onGreet: () => void;
  onHover: (active: boolean) => void;
}) {
  const asset = useGLTF(MODEL_URL, false, true);
  const scene = useMemo(() => {
    const copy = clone(asset.scene);
    simplifyHitAreas(copy);
    return copy;
  }, [asset.scene]);
  const parts = useMemo(() => {
    const head = scene.getObjectByName("Head"), torso = scene.getObjectByName("Torso");
    const eyes = ["EyeL", "EyeR"].flatMap((name) => scene.getObjectByName(name) ?? []);
    if (!head || !torso || eyes.length !== 2) throw new Error("The developer asset is missing its head, torso or eyes");
    return { head, torso, eyes, headY: head.position.y };
  }, [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const wave = useRef<THREE.AnimationAction | null>(null);
  const idle = useRef<THREE.AnimationAction | null>(null);
  const clock = useRef({ time: 0, tilt: 0 });
  const inside = useRef(false);
  const leaving = useRef(0);
  useEffect(() => () => window.clearTimeout(leaving.current), []);

  useEffect(() => {
    const idleClip = THREE.AnimationClip.findByName(asset.animations, "Idle");
    const waveClip = THREE.AnimationClip.findByName(asset.animations, "Wave");
    if (!idleClip || !waveClip || !scene.getObjectByName("LaptopScreenAnchor")) {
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
    const finished = () => { wave.current?.fadeOut(FADE); idle.current?.reset().fadeIn(FADE).play(); };
    mixer.addEventListener("finished", finished);
    return () => {
      mixer.removeEventListener("finished", finished);
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose(); });
    };
  }, [asset.animations, mixer, scene]);

  useEffect(() => {
    greet.greet = () => {
      if (wave.current?.isRunning()) return;
      idle.current?.fadeOut(FADE);
      wave.current?.reset().fadeIn(FADE).play();
    };
    return () => { greet.greet = () => {}; };
  }, [greet]);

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
    parts.head.rotation.set(Math.sin(state.time * .53) * .008, Math.sin(state.time * .37) * .022, state.tilt + Math.sin(state.time * .71) * .006);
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
    <CharacterEyes still={still} eyes={parts.eyes} />
  </group>;
}
