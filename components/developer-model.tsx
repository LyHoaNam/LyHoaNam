"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";
import { CharacterEyes } from "./character-eyes";

export type Greeting = { request: () => void };

export function DeveloperModel({ paused, reducedMotion, greeting, onReady, onSelect, onHover }: {
  paused: boolean;
  reducedMotion: boolean;
  greeting: React.RefObject<Greeting>;
  onReady: () => void;
  onSelect: () => void;
  onHover: (active: boolean) => void;
}) {
  const asset = useGLTF("/models/developer.glb");
  const scene = useMemo(() => {
    const model = clone(asset.scene);
    // Replace the baked dark eyes; their old catchlights sit behind the new whites.
    const eyes = model.getObjectByName("Dark_eyes");
    if (eyes) eyes.visible = false;
    return model;
  }, [asset.scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const wave = useRef<THREE.AnimationAction | null>(null);
  const cooldown = useRef(0);
  const idle = useRef<THREE.AnimationAction | null>(null);
  useEffect(() => {
    const idleClip = THREE.AnimationClip.findByName(asset.animations, "Idle");
    const waveClip = THREE.AnimationClip.findByName(asset.animations, "Wave");
    if (!idleClip || !waveClip || !scene.getObjectByName("LaptopScreenAnchor")) {
      throw new Error("The developer asset is missing its animation or anchor contract");
    }
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) { node.castShadow = true; node.receiveShadow = true; }
    });
    idle.current = mixer.clipAction(idleClip).play();
    wave.current = mixer.clipAction(waveClip).setLoop(THREE.LoopOnce, 1);
    wave.current.clampWhenFinished = true;
    const finished = () => {
      wave.current?.fadeOut(.16);
      idle.current?.reset().fadeIn(.16).play();
      cooldown.current = .35;
    };
    mixer.addEventListener("finished", finished);
    onReady();
    return () => {
      mixer.removeEventListener("finished", finished);
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose(); });
    };
  }, [asset.animations, mixer, scene, onReady]);
  useEffect(() => {
    greeting.current.request = () => {
      if (paused || reducedMotion || cooldown.current > 0 || wave.current?.isRunning()) return;
      idle.current?.fadeOut(.18);
      wave.current?.reset().fadeIn(.18).play();
    };
    if (reducedMotion) { wave.current?.stop(); idle.current?.reset().play(); mixer.setTime(0); }
    return () => { greeting.current.request = () => {}; };
  }, [greeting, paused, reducedMotion, mixer]);
  useFrame((_, delta) => {
    if (paused || reducedMotion) return;
    const step = Math.min(delta, .05);
    cooldown.current = Math.max(0, cooldown.current - step);
    mixer.update(step);
  });
  const hover = (event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); onHover(true); };
  return <group name="DeveloperPlacement" position={[-2.38, -.60, .15]} rotation={[0, .62, -.025]} scale={1.08}
    onPointerEnter={hover} onPointerLeave={() => onHover(false)}
    onClick={(event) => { event.stopPropagation(); onSelect(); }}>
    <primitive object={scene} dispose={null} />
    <CharacterEyes paused={paused} reducedMotion={reducedMotion} />
  </group>;
}
