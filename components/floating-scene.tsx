"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { DeveloperModel } from "./developer-model";
import { CharacterLights } from "./character-lights";
import { FLOATING_BOX, SEATED_BOX, projectBox } from "./character-frame";
import type { CharacterControls } from "./character-controls";

const FOV = 32;
const noop = () => {};

/** Where the seated character sits inside this canvas, as fractions of its width and height. */
export type SeatedFraction = { left: number; top: number; width: number; height: number };

type FloatingSceneProps = {
  controls: CharacterControls;
  frameloop: "always" | "demand" | "never";
  dpr: number;
  still: boolean;
  reducedMotion: boolean;
  onReady: (fraction: SeatedFraction) => void;
  onFailed: () => void;
};

// Frames the whole standing figure and reports where the seated one falls, so the page can line it up with the hero.
function Framing({ onReady }: { onReady: (fraction: SeatedFraction) => void }) {
  const { camera, size, scene, invalidate } = useThree();
  const reported = useRef("");
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const placement = scene.getObjectByName("DeveloperPlacement");
    if (!placement) return;
    placement.updateWorldMatrix(true, false);
    const box = FLOATING_BOX.clone().applyMatrix4(placement.matrixWorld);
    const centre = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
    const aspect = size.width / Math.max(size.height, 1);
    const height = Math.max(extent.y, extent.x / aspect) * 1.04;
    camera.fov = FOV;
    camera.position.set(centre.x, centre.y, box.max.z + height / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))));
    camera.lookAt(centre.x, centre.y, centre.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const seated = projectBox(SEATED_BOX, placement.matrixWorld, camera, new DOMRect(0, 0, 1, 1));
    const key = `${seated.x.toFixed(4)},${seated.y.toFixed(4)},${seated.width.toFixed(4)},${seated.height.toFixed(4)}`;
    if (reported.current !== key) {
      reported.current = key;
      onReady({ left: seated.x, top: seated.y, width: seated.width, height: seated.height });
    }
    invalidate();
  });
  return null;
}

function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas, onLost]);
  return null;
}

export default function FloatingScene({ controls, frameloop, dpr, still, reducedMotion, onReady, onFailed }: FloatingSceneProps) {
  return (
    // Measured without transforms: the stage is scaled up while it flies, and the canvas must keep its resting size.
    <Canvas className="floating-canvas" aria-hidden="true" camera={{ position: [0, 0, 14], fov: FOV }} dpr={dpr} resize={{ offsetSize: true }}
      gl={{ alpha: true, antialias: true }} frameloop={frameloop}>
      <ContextWatch onLost={onFailed} />
      <CharacterLights shadows={false} />
      <Suspense fallback={null}>
        <DeveloperModel furniture={false} still={still} reducedMotion={reducedMotion} position={[0, 0, 0]} scale={1} greet={controls}
          onSelect={noop} onGreet={noop} onHover={noop} />
        <Framing onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
