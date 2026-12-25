"use client";

import { Canvas, useFrame, useStore, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import { DeveloperModel } from "./developer-model";
import { CharacterLights } from "./character-lights";
import { FLOATING_BOX, SEATED_BOX, projectBox, throughBleed, throughRect, BLEED, type CharacterView } from "./character-frame";
import type { CharacterControls } from "./character-controls";

const FOV = 32;
const noop = () => {};

/** Where the seated character sits inside this canvas, as fractions of its width and height. */
export type SeatedFraction = { left: number; top: number; width: number; height: number };

/** One moment of the flight between the chair and the corner. */
export type Approach = {
  /** The hero's view of the character, and the place on the page the stage has at the chair. */
  view: CharacterView; seat: DOMRect;
  /** How near the stage is: 0 corner, 1 chair. */
  near: number;
  /** Where the stage is at the chair, and where it is now. */
  start: DOMRect; stage: DOMRect;
};
type Fly = (delta: number) => Approach | null;

type FloatingSceneProps = {
  fly: Fly;
  controls: CharacterControls;
  frameloop: "always" | "demand" | "never";
  dpr: number;
  still: boolean;
  reducedMotion: boolean;
  onReady: (fraction: SeatedFraction) => void;
  onFailed: () => void;
};

// Frames the whole standing figure and reports where the seated one falls, so the page can line it up with the hero.
const BLED = throughBleed();

// On the way to and from the chair the camera moves over to the hero's own view, so the swap there changes nothing on screen.
function Framing({ fly, onReady }: { fly: Fly; onReady: (fraction: SeatedFraction) => void }) {
  const { camera, size, scene, invalidate } = useThree();
  const store = useStore();
  const home = useRef<{ position: THREE.Vector3; quaternion: THREE.Quaternion; projection: THREE.Matrix4 } | null>(null);
  const aim = useCallback((delta: number) => {
    const placement = scene.getObjectByName("DeveloperPlacement");
    if (!home.current || !placement) return;
    const { position, quaternion, projection } = home.current;
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.projectionMatrix.copy(projection);
    const state = fly(delta);
    const course = scene.getObjectByName("LaptopCourse");
    if (course) { course.matrix.identity(); course.matrixWorldNeedsUpdate = true; }
    if (state && state.near > 0) {
      placement.updateWorldMatrix(true, false);
      const seatAt = state.view.position.clone().applyMatrix4(placement.matrixWorld);
      const seatTurn = placement.getWorldQuaternion(new THREE.Quaternion()).multiply(state.view.quaternion);
      camera.position.lerp(seatAt, state.near);
      camera.quaternion.slerp(seatTurn, state.near);
      const target = throughRect(state.view.canvas, state.seat).multiply(state.view.projection);
      camera.projectionMatrix.elements.forEach((value, index, elements) => { elements[index] = THREE.MathUtils.lerp(value, target.elements[index], state.near); });
      if (course && state.near < 1) {
        // The laptop has left the hands: it flies on from the chair, while the stage carries the body off to the corner.
        const seen = throughRect(state.start, state.stage).multiply(target).multiply(new THREE.Matrix4().compose(seatAt, seatTurn, new THREE.Vector3(1, 1, 1)).invert());
        const drawn = camera.projectionMatrix.clone().multiply(new THREE.Matrix4().compose(camera.position, camera.quaternion, new THREE.Vector3(1, 1, 1)).invert());
        course.matrix.copy(placement.matrixWorld).invert().multiply(drawn.invert()).multiply(seen).multiply(placement.matrixWorld);
      }
    }
    camera.projectionMatrix.premultiply(BLED);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }, [fly, camera, scene]);
  useFrame((_, delta) => aim(delta));
  // Changing the resolution clears the canvas. Drawing again in the same task keeps an empty frame off the screen.
  useEffect(() => store.subscribe((state, before) => {
    if (state.viewport.dpr === before.viewport.dpr && state.size === before.size) return;
    aim(0);
    state.gl.render(state.scene, state.camera);
  }), [store, aim]);
  const reported = useRef("");
  useEffect(() => {
    const placement = scene.getObjectByName("DeveloperPlacement");
    if (!placement) return;
    placement.updateWorldMatrix(true, false);
    const box = FLOATING_BOX.clone().applyMatrix4(placement.matrixWorld);
    const centre = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
    const aspect = size.width / (1 + BLEED.right) / Math.max(size.height / (1 + BLEED.top), 1);
    const height = Math.max(extent.y, extent.x / aspect) * 1.04;
    // The box without the bleed; aim() adds that.
    const resting = new THREE.PerspectiveCamera(FOV, aspect, .1, 1000);
    resting.position.set(centre.x, centre.y, box.max.z + height / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))));
    resting.lookAt(centre.x, centre.y, centre.z);
    resting.updateMatrixWorld();
    home.current = { position: resting.position, quaternion: resting.quaternion, projection: resting.projectionMatrix };
    const seated = projectBox(SEATED_BOX, placement.matrixWorld, resting, new DOMRect(0, 0, 1, 1));
    const key = `${seated.x.toFixed(4)},${seated.y.toFixed(4)},${seated.width.toFixed(4)},${seated.height.toFixed(4)}`;
    if (reported.current !== key) {
      reported.current = key;
      onReady({ left: seated.x, top: seated.y, width: seated.width, height: seated.height });
    }
    aim(0);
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

export default function FloatingScene({ fly, controls, frameloop, dpr, still, reducedMotion, onReady, onFailed }: FloatingSceneProps) {
  return (
    // Measured without transforms: the stage is scaled up while it flies, and the canvas must keep its resting size.
    <Canvas className="floating-canvas" aria-hidden="true" camera={{ position: [0, 0, 14], fov: FOV }} dpr={dpr} resize={{ offsetSize: true }}
      gl={{ alpha: true, antialias: true }} frameloop={frameloop}>
      <ContextWatch onLost={onFailed} />
      <CharacterLights shadows={false} />
      <Suspense fallback={null}>
        <DeveloperModel furniture={false} still={still} reducedMotion={reducedMotion} position={[0, 0, 0]} scale={1} greet={controls}
          onSelect={noop} onGreet={noop} onHover={noop} />
        <Framing fly={fly} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
