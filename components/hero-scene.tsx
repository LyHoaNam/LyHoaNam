"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, RoundedBox } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { DeveloperModel } from "./developer-model";
import { CharacterLights } from "./character-lights";
import { SEATED_BOX, projectBox, type CharacterView } from "./character-frame";
import type { CharacterControls } from "./character-controls";
import { technologies, type HighlightedTechnology } from "@/content/portfolio";

/** Shared with the stage, which owns dragging so that it works outside the canvas objects too. */
export type StageControls = CharacterControls & {
  /** Where the seated character is on screen, for the floating character to take over from. */
  characterRect: () => DOMRect | null;
  /** The hero's camera as the character sees it, so the floating character can land on the same pixels. */
  characterView: () => CharacterView | null;
  yaw: number;
  pitch: number;
  limit: number;
  moved: boolean;
  invalidate: () => void;
};

type SceneProps = {
  compact: boolean;
  /** The floating character has the body; the chair stays. */
  characterHidden: boolean;
  /** Not visible: stop rendering. */
  paused: boolean;
  /** Visible but motionless: reduced motion or the visitor's pause button. */
  still: boolean;
  reducedMotion: boolean;
  controls: StageControls;
  onReady: () => void;
  onLost: () => void;
  onRestored: () => void;
  onGreet: () => void;
  onOpenSkills: (groupId?: string) => void;
};

type Vector = [number, number, number];
type Layout = {
  view: [number, number];
  limit: number;
  character: Vector;
  characterScale: number;
  screen: Vector;
  screenScale: number;
  orbit: [number, number];
  logoScale: number;
};

// World units visible at the character's depth. app/scene.css repeats `view` to place the HTML around the scene.
const WIDE: Layout = { view: [8.6, 8.6], limit: .38, character: [-1.42, -.74, 0], characterScale: 1, screen: [2.18, 1.4, -.3], screenScale: .385, orbit: [1.44, 1.75], logoScale: .84 };
const TALL: Layout = { view: [6.7, 9.9], limit: .35, character: [-.66, -1.64, 0], characterScale: .92, screen: [.05, 3.02, -.5], screenScale: .5, orbit: [2.35, 1.4], logoScale: .86 };
const TALL_BELOW = .88;
const FOV = 32;
const layoutFor = (width: number, height: number) => width / Math.max(height, 1) < TALL_BELOW ? TALL : WIDE;

/* ---------- Floating screen ---------- */

const STEPS = ["plan", "build", "check", "ship"];
const STEP_SECONDS = 1.9;
const SCREEN_PIXELS: [number, number] = [1024, 600];
const MONO = '700 {size}px "JetBrains Mono", "SFMono-Regular", Consolas, monospace';

function drawSteps(canvas: HTMLCanvasElement, active: number, compact: boolean) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const [width, height] = SCREEN_PIXELS;
  context.fillStyle = "#1f2736";
  context.fillRect(0, 0, width, height);
  context.textBaseline = "middle";
  if (compact) {
    context.textAlign = "center";
    context.fillStyle = "#f8d96a";
    context.font = MONO.replace("{size}", "230");
    context.fillText(STEPS[active], width / 2, height * .45);
    STEPS.forEach((_, index) => {
      context.fillStyle = index === active ? "#f8d96a" : "#55617a";
      context.beginPath();
      context.arc(width / 2 + (index - 1.5) * 90, height * .82, 20, 0, Math.PI * 2);
      context.fill();
    });
    return;
  }
  context.textAlign = "left";
  const row = height / STEPS.length;
  STEPS.forEach((step, index) => {
    const middle = row * (index + .5);
    const current = index === active;
    if (current) {
      context.fillStyle = "#f8d96a";
      context.beginPath();
      context.roundRect(36, middle - row * .43, width - 72, row * .86, 30);
      context.fill();
    }
    context.font = MONO.replace("{size}", "104");
    context.fillStyle = current ? "#18243a" : "#c9d1de";
    context.fillText(step, 250, middle + 6);
    context.fillStyle = current ? "#18243a" : index < active ? "#6fd08c" : "#7f8ba3";
    context.fillText(index < active ? "✓" : index === 0 ? "•" : "→", 96, middle + 6);
  });
}

function FloatingScreen({ layout, compact, still, onHover, onSelect }: { layout: Layout; compact: boolean; still: boolean; onHover: (active: boolean) => void; onSelect: () => void }) {
  const invalidate = useThree((state) => state.invalidate);
  const [step, setStep] = useState(0);
  const elapsed = useRef(0);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = SCREEN_PIXELS;
    const created = new THREE.CanvasTexture(canvas);
    created.colorSpace = THREE.SRGBColorSpace;
    created.anisotropy = 8;
    return created;
  }, []);
  useEffect(() => {
    let current = true;
    const draw = () => {
      if (!current) return;
      drawSteps(texture.image as HTMLCanvasElement, step, compact);
      texture.needsUpdate = true;
      invalidate();
    };
    draw();
    // Redraw once the web font is in; canvas text does not update by itself.
    document.fonts?.ready.then(draw);
    return () => { current = false; };
  }, [texture, step, compact, invalidate]);
  useFrame((_, delta) => {
    if (still) return;
    elapsed.current += Math.min(delta, .05);
    if (elapsed.current >= STEP_SECONDS) { elapsed.current = 0; setStep((value) => (value + 1) % STEPS.length); }
  });
  return (
    <group position={layout.screen} rotation={[.03, -.1, -.02]} scale={layout.screenScale}
      onPointerEnter={(event) => { event.stopPropagation(); onHover(true); }} onPointerLeave={() => onHover(false)}
      onClick={(event) => { event.stopPropagation(); onSelect(); }}>
      <object3D name="FloatingScreenAnchor" position={[0, -1.1, -.12]} />
      <RoundedBox args={[3.75, 2.4, .2]} radius={.18}><meshStandardMaterial color="#777b89" roughness={.3} metalness={.18} /></RoundedBox>
      <RoundedBox args={[3.5, 2.14, .07]} radius={.11} position={[0, 0, .1]}><meshStandardMaterial color="#1f2736" roughness={.5} /></RoundedBox>
      <mesh position={[0, 0, .14]}><planeGeometry args={[3.3, 1.934]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
    </group>
  );
}

function Beam() {
  const beam = useRef<THREE.Mesh>(null);
  const scratch = useMemo(() => ({ strength: { value: 1 }, start: new THREE.Vector3(), end: new THREE.Vector3(), direction: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  useFrame(({ scene }, delta) => {
    // The light comes out of the open laptop: it goes with the lid, and with the laptop.
    const laptop = scene.getObjectByName("Laptop"), lid = scene.getObjectByName("LaptopLid");
    const open = laptop?.visible && lid ? THREE.MathUtils.smoothstep(Math.abs(lid.quaternion.w), .75, 1) : 0;
    scratch.strength.value = THREE.MathUtils.damp(scratch.strength.value, open, 9, Math.min(delta, .05));
    const start = scene.getObjectByName("LaptopScreenAnchor");
    const end = scene.getObjectByName("FloatingScreenAnchor");
    if (!beam.current?.parent || !start || !end) return;
    beam.current.parent.worldToLocal(start.getWorldPosition(scratch.start));
    beam.current.parent.worldToLocal(end.getWorldPosition(scratch.end));
    scratch.direction.subVectors(scratch.end, scratch.start);
    beam.current.position.addVectors(scratch.start, scratch.end).multiplyScalar(.5);
    beam.current.scale.set(1, scratch.direction.length(), 1);
    beam.current.quaternion.setFromUnitVectors(scratch.up, scratch.direction.normalize());
  });
  // Drawn first and blended by hand, so the light stays behind the head and the logos at every angle.
  // Fading by viewing angle leaves no hard outline where the cone turns away.
  return <mesh ref={beam} raycast={() => null} renderOrder={-1}>
    <cylinderGeometry args={[.95, .1, 1, 32, 1, true]} />
    <shaderMaterial depthWrite={false} depthTest={false} side={THREE.DoubleSide} uniforms={{ strength: scratch.strength }} blending={THREE.CustomBlending} blendSrc={THREE.OneFactor} blendDst={THREE.OneMinusSrcAlphaFactor}
      vertexShader={`varying vec2 beamUv; varying vec3 beamNormal; varying vec3 beamView; void main() { beamUv = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); beamNormal = normalMatrix * normal; beamView = -view.xyz; gl_Position = projectionMatrix * view; }`}
      fragmentShader={`varying vec2 beamUv; varying vec3 beamNormal; varying vec3 beamView; uniform float strength; void main() { float edge = pow(abs(dot(normalize(beamNormal), normalize(beamView))), 1.6); float fade = sin(beamUv.y * 3.14159265); float alpha = .3 * strength * edge * fade; gl_FragColor = vec4(vec3(1.0, .80, .30) * alpha, alpha); }`} />
  </mesh>;
}

/* ---------- Technology logos ---------- */

type LogoLayer = { path: string; color: string; depth: number; z?: number };
// Official outlines, extruded. Some colours are darker than the brand, because the scene light brightens them.
const LOGO_PATHS: Record<string, LogoLayer[]> = {
  vue: [
    { path: "M161.1 0L130.9 52.35 100.65 0H0l130.88 226.69L261.75 0z", color: "#41b883", depth: 30 },
    { path: "M161.1 0L130.9 52.35 100.65 0H52.35l78.52 136.01L209.4 0z", color: "#35495e", depth: 30, z: 8 },
  ],
  claude: [{ path: "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z", color: "#c8603f", depth: 3 }],
  go: [{ path: "M1.811 10.231c-.047 0-.058-.023-.035-.059l.246-.315c.023-.035.081-.058.128-.058h4.172c.046 0 .058.035.035.07l-.199.303c-.023.036-.082.07-.117.07zM.047 11.306c-.047 0-.059-.023-.035-.058l.245-.316c.023-.035.082-.058.129-.058h5.328c.047 0 .07.035.058.07l-.093.28c-.012.047-.058.07-.105.07zm2.828 1.075c-.047 0-.059-.035-.035-.07l.163-.292c.023-.035.07-.07.117-.07h2.337c.047 0 .07.035.07.082l-.023.28c0 .047-.047.082-.082.082zm12.129-2.36c-.736.187-1.239.327-1.963.514-.176.046-.187.058-.34-.117-.174-.199-.303-.327-.548-.444-.737-.362-1.45-.257-2.115.175-.795.514-1.204 1.274-1.192 2.22.011.935.654 1.706 1.577 1.835.795.105 1.46-.175 1.987-.77.105-.13.198-.27.315-.434H10.47c-.245 0-.304-.152-.222-.35.152-.362.432-.97.596-1.274a.315.315 0 0 1 .292-.187h4.253c-.023.316-.023.631-.07.947a4.983 4.983 0 0 1-.958 2.29c-.841 1.11-1.94 1.8-3.33 1.986-1.145.152-2.209-.07-3.143-.77-.865-.655-1.356-1.52-1.484-2.595-.152-1.274.222-2.419.993-3.424.83-1.086 1.928-1.776 3.272-2.02 1.098-.2 2.15-.07 3.096.571.62.41 1.063.97 1.356 1.648.07.105.023.164-.117.2zm3.868 6.461c-1.064-.024-2.034-.328-2.852-1.029a3.665 3.665 0 0 1-1.262-2.255c-.21-1.32.152-2.489.947-3.529.853-1.122 1.881-1.706 3.272-1.95 1.192-.21 2.314-.095 3.33.595.923.63 1.496 1.484 1.648 2.605.198 1.578-.257 2.863-1.344 3.962-.771.783-1.718 1.273-2.805 1.495-.315.06-.63.07-.934.106zm2.78-4.72c-.011-.153-.011-.27-.034-.387-.21-1.157-1.274-1.81-2.384-1.554-1.087.245-1.788.935-2.045 2.033-.21.912.234 1.835 1.075 2.21.643.28 1.285.244 1.905-.07.923-.48 1.425-1.228 1.484-2.233z", color: "#00a3cc", depth: 2.4 }],
  n8n: [{ path: "M21.4737 5.6842c-1.1772 0-2.1663.8051-2.4468 1.8947h-2.8955c-1.235 0-2.289.893-2.492 2.111l-.1038.623a1.263 1.263 0 0 1-1.246 1.0555H11.289c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947s-2.1663.8051-2.4467 1.8947H4.973c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947C1.1311 9.4737 0 10.6047 0 12s1.131 2.5263 2.5263 2.5263c1.1772 0 2.1663-.8051 2.4468-1.8947h1.4223c.2804 1.0896 1.2696 1.8947 2.4467 1.8947 1.1772 0 2.1663-.8051 2.4468-1.8947h1.0008a1.263 1.263 0 0 1 1.2459 1.0555l.1038.623c.203 1.218 1.257 2.111 2.492 2.111h.3692c.2804 1.0895 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263c-1.1772 0-2.1664.805-2.4468 1.8947h-.3692a1.263 1.263 0 0 1-1.246-1.0555l-.1037-.623A2.52 2.52 0 0 0 13.9607 12a2.52 2.52 0 0 0 .821-1.4794l.1038-.623a1.263 1.263 0 0 1 1.2459-1.0555h2.8955c.2805 1.0896 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263m0 1.2632a1.263 1.263 0 0 1 1.2631 1.2631 1.263 1.263 0 0 1-1.2631 1.2632 1.263 1.263 0 0 1-1.2632-1.2632 1.263 1.263 0 0 1 1.2632-1.2631M2.5263 10.7368A1.263 1.263 0 0 1 3.7895 12a1.263 1.263 0 0 1-1.2632 1.2632A1.263 1.263 0 0 1 1.2632 12a1.263 1.263 0 0 1 1.2631-1.2632m6.3158 0A1.263 1.263 0 0 1 10.1053 12a1.263 1.263 0 0 1-1.2632 1.2632A1.263 1.263 0 0 1 7.579 12a1.263 1.263 0 0 1 1.2632-1.2632m10.1053 3.7895a1.263 1.263 0 0 1 1.2631 1.2632 1.263 1.263 0 0 1-1.2631 1.2631 1.263 1.263 0 0 1-1.2632-1.2631 1.263 1.263 0 0 1 1.2632-1.2632", color: "#ea4b71", depth: 2.4 }],
};

const LOGO_SIZE = .74;
const WIDE_LOGO_SIZE = .98; // Go and n8n are much wider than tall
const ORBIT_SECONDS = 90;

function PathLogo({ layers }: { layers: LogoLayer[] }) {
  const parts = useMemo(() => {
    const geometries = layers.map((layer) => {
      const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${layer.path}"/></svg>`);
      const geometry = new THREE.ExtrudeGeometry(svg.paths.flatMap((path) => SVGLoader.createShapes(path)), { depth: layer.depth, bevelEnabled: false, curveSegments: 6 });
      // SVG's y axis points down; a half turn keeps the triangle winding, unlike a mirror.
      geometry.rotateX(Math.PI);
      geometry.translate(0, 0, layer.depth / 2 + (layer.z ?? 0));
      return geometry;
    });
    const bounds = new THREE.Box3();
    geometries.forEach((geometry) => { geometry.computeBoundingBox(); if (geometry.boundingBox) bounds.union(geometry.boundingBox); });
    const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    const scale = Math.min(LOGO_SIZE / size.y, (size.x > size.y * 1.6 ? WIDE_LOGO_SIZE : LOGO_SIZE) / size.x);
    return geometries.map((geometry, index) => ({ geometry: geometry.translate(-center.x, -center.y, 0).scale(scale, scale, scale), color: layers[index].color }));
  }, [layers]);
  useEffect(() => () => parts.forEach((part) => part.geometry.dispose()), [parts]);
  return <>{parts.map((part) => <mesh key={part.color} geometry={part.geometry}><meshStandardMaterial color={part.color} roughness={.42} /></mesh>)}</>;
}

// The letters belong to the face's own texture, so they cannot drift away from it.
function LetterFace({ text, z, size }: { text: string; z: number; size: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#fff";
      context.font = '800 150px "Helvetica Neue", Arial, sans-serif';
      const box = context.measureText(text);
      const x = 128 - (box.actualBoundingBoxRight - box.actualBoundingBoxLeft) / 2;
      const y = 128 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
      context.fillText(text, x, y);
    }
    const created = new THREE.CanvasTexture(canvas);
    created.colorSpace = THREE.SRGBColorSpace;
    created.anisotropy = 8;
    return created;
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={[0, 0, z]}><planeGeometry args={[size, size]} /><meshBasicMaterial map={texture} transparent toneMapped={false} /></mesh>;
}

function TechLogo({ id }: { id: string }) {
  if (id === "typescript") return <><RoundedBox args={[.7, .7, .2]} radius={.09}><meshStandardMaterial color="#3178c6" roughness={.4} /></RoundedBox><LetterFace text="TS" z={.106} size={.68} /></>;
  if (id === "next") return <><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.38, .38, .16, 40]} /><meshStandardMaterial color="#16181d" roughness={.5} /></mesh><LetterFace text="N" z={.086} size={.72} /></>;
  if (id === "react") return <group>{[0, Math.PI / 3, -Math.PI / 3].map((rotation) => <group key={rotation} rotation={[0, 0, rotation]}><mesh scale={[1, .4, 1]}><torusGeometry args={[.38, .036, 10, 40]} /><meshStandardMaterial color="#0fa3d1" roughness={.4} /></mesh></group>)}<mesh><sphereGeometry args={[.085, 16, 12]} /><meshStandardMaterial color="#0fa3d1" /></mesh></group>;
  if (id === "sql") return <group rotation={[.38, 0, 0]}>{[-.23, 0, .23].map((y) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[.32, .32, .18, 40]} /><meshStandardMaterial color="#d9822b" roughness={.45} /></mesh>)}</group>;
  return LOGO_PATHS[id] ? <PathLogo layers={LOGO_PATHS[id]} /> : null;
}

// A rounded rectangle rather than an ellipse: logos and labels pass the screen's corners without covering them.
// Sampled at equal distances, so the logos keep the same spacing all the way round.
const ORBIT_SAMPLES = 180;
const orbits = new Map<Layout, THREE.Vector3[]>();
function orbitPoints(layout: Layout) {
  let points = orbits.get(layout);
  if (!points) {
    const square = (value: number) => Math.sign(value) * Math.abs(value) ** .64;
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 120 }, (_, index) => {
      const angle = Math.PI / 2 + (index / 120) * Math.PI * 2;
      return new THREE.Vector3(layout.screen[0] + square(Math.cos(angle)) * layout.orbit[0], layout.screen[1] + .16 + square(Math.sin(angle)) * layout.orbit[1], layout.screen[2]);
    }), true);
    curve.arcLengthDivisions = 720;
    points = curve.getSpacedPoints(ORBIT_SAMPLES);
    orbits.set(layout, points);
  }
  return points;
}

function pointOnOrbit(layout: Layout, turn: number, target: THREE.Vector3) {
  const points = orbitPoints(layout);
  const place = (((turn % 1) + 1) % 1) * ORBIT_SAMPLES;
  const index = Math.min(Math.floor(place), ORBIT_SAMPLES - 1);
  return target.lerpVectors(points[index], points[index + 1], place - index);
}

function TechnologyObject({ tech, index, layout, still, label, onSelect, onHover }: { tech: HighlightedTechnology; index: number; layout: Layout; still: boolean; label: boolean; onSelect: () => void; onHover: (active: boolean) => void }) {
  const group = useRef<THREE.Group>(null);
  const logo = useRef<THREE.Group>(null);
  const elapsed = useRef(0);
  const invalidate = useThree((state) => state.invalidate);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const start = index / technologies.length;
  const emphasis = pressed ? .92 : hovered ? 1.16 : 1;
  useEffect(() => { invalidate(); }, [emphasis, invalidate]);
  useEffect(() => {
    if (!pressed) return;
    // Drags and taps can end anywhere on the page.
    const release = () => setPressed(false);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => { window.removeEventListener("pointerup", release); window.removeEventListener("pointercancel", release); };
  }, [pressed]);
  useFrame((_, delta) => {
    if (!group.current || !logo.current) return;
    if (!still) elapsed.current += Math.min(delta, .05);
    pointOnOrbit(layout, start + elapsed.current / ORBIT_SECONDS, group.current.position);
    logo.current.rotation.y = Math.sin(elapsed.current * .45 + index) * .22;
    const scale = THREE.MathUtils.damp(logo.current.scale.x, emphasis, 18, Math.min(delta, .05));
    logo.current.scale.setScalar(Math.abs(scale - emphasis) < .002 ? emphasis : scale);
    if (scale !== emphasis) invalidate();
  });
  return (
    <group ref={group}>
      <group scale={layout.logoScale} onClick={(event) => { event.stopPropagation(); onSelect(); }}
        onPointerDown={() => setPressed(true)}
        onPointerEnter={(event) => { event.stopPropagation(); if (event.pointerType !== "touch") setHovered(true); onHover(true); }} onPointerLeave={() => { setHovered(false); onHover(false); }}>
        <group ref={logo}><TechLogo id={tech.id} /></group>
        <mesh visible={false}><sphereGeometry args={[.5, 12, 10]} /></mesh>
      </group>
      {label && <Html center position={[0, -.52 * layout.logoScale, 0]} zIndexRange={[3, 0]} style={{ pointerEvents: "none" }}><span className={`scene-label ${hovered || pressed ? "is-active" : ""}`} aria-hidden="true">{tech.name}</span></Html>}
    </group>
  );
}

function OrbitPath({ layout }: { layout: Layout }) {
  const points = useMemo(() => orbitPoints(layout).map((point) => point.clone().setZ(point.z - .25)), [layout]);
  return <Line points={points} color="#8fb0c4" opacity={.45} transparent lineWidth={1.2} dashed dashSize={.09} gapSize={.09} raycast={() => null} />;
}

/* ---------- Scene ---------- */

function GroundShadow({ position, size }: { position: Vector; size: [number, number] }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(45,60,89,.42)");
      gradient.addColorStop(1, "rgba(45,60,89,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);
  return <mesh position={position} raycast={() => null}><planeGeometry args={size} /><meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} /></mesh>;
}

function Framing({ layout }: { layout: Layout }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const aspect = size.width / Math.max(size.height, 1);
    const height = Math.max(layout.view[1], layout.view[0] / aspect);
    camera.fov = FOV;
    camera.position.set(0, 0, height / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))));
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, layout, invalidate]);
  return null;
}

function SceneContents({ compact, characterHidden, still, reducedMotion, controls, onReady, onGreet, onOpenSkills }: SceneProps) {
  const { size, gl, invalidate, scene, camera } = useThree();
  const layout = layoutFor(size.width, size.height);
  const presentation = useRef<THREE.Group>(null);
  const frames = useRef(0);
  const [tapped, setTapped] = useState<HighlightedTechnology | null>(null);

  useEffect(() => {
    controls.invalidate = invalidate;
    controls.limit = layout.limit;
    controls.yaw = THREE.MathUtils.clamp(controls.yaw, -layout.limit, layout.limit);
    return () => { controls.invalidate = () => {}; };
  }, [controls, invalidate, layout]);
  useEffect(() => { invalidate(); }, [invalidate, still, compact, tapped, characterHidden]);
  useEffect(() => {
    controls.characterRect = () => {
      const placement = scene.getObjectByName("DeveloperPlacement");
      if (!placement) return null;
      placement.updateWorldMatrix(true, false);
      return projectBox(SEATED_BOX, placement.matrixWorld, camera, gl.domElement.getBoundingClientRect());
    };
    controls.characterView = () => {
      const placement = scene.getObjectByName("DeveloperPlacement");
      if (!placement) return null;
      placement.updateWorldMatrix(true, false);
      const position = new THREE.Vector3(), quaternion = new THREE.Quaternion();
      placement.matrixWorld.clone().invert().multiply(camera.matrixWorld).decompose(position, quaternion, new THREE.Vector3());
      return { position, quaternion, projection: camera.projectionMatrix.clone(), canvas: gl.domElement.getBoundingClientRect() };
    };
    return () => { controls.characterRect = () => null; controls.characterView = () => null; };
  }, [controls, scene, camera, gl]);
  useEffect(() => {
    if (!tapped) return;
    // Small screens hide resting labels: name the logo first, then let the drawer cover the scene.
    const open = window.setTimeout(() => onOpenSkills(tapped.skillGroupId), 260);
    const hide = window.setTimeout(() => setTapped(null), 2500);
    return () => { window.clearTimeout(open); window.clearTimeout(hide); };
  }, [tapped, onOpenSkills]);

  const hover = (active: boolean) => { gl.domElement.style.cursor = active ? "pointer" : ""; };
  const press = (action: () => void) => () => { if (!controls.moved) action(); };
  const selectTechnology = (tech: HighlightedTechnology) => {
    if (compact) setTapped(tech);
    else onOpenSkills(tech.skillGroupId);
  };

  useFrame((_, delta) => {
    if (frames.current < 3) {
      frames.current++;
      invalidate();
      if (frames.current === 3) onReady();
    }
    if (!presentation.current) return;
    const { rotation } = presentation.current;
    const step = Math.min(delta, .05);
    rotation.x = reducedMotion ? controls.pitch : THREE.MathUtils.damp(rotation.x, controls.pitch, 12, step);
    rotation.y = reducedMotion ? controls.yaw : THREE.MathUtils.damp(rotation.y, controls.yaw, 12, step);
    if (Math.abs(rotation.y - controls.yaw) + Math.abs(rotation.x - controls.pitch) > .0005) invalidate();
  });

  return (
    <>
      <Framing layout={layout} />
      <CharacterLights shadows={!compact} />
      <group ref={presentation}>
        <GroundShadow position={[layout.character[0] + .55, layout.character[1] - 2.88 * layout.characterScale, 0]} size={[3.4, .5]} />
        <OrbitPath layout={layout} />
        <FloatingScreen layout={layout} compact={compact} still={still} onHover={hover} onSelect={press(() => onOpenSkills("ai"))} />
        <DeveloperModel hidden={characterHidden} still={still} reducedMotion={reducedMotion} position={layout.character} scale={layout.characterScale} greet={controls} onHover={hover} onGreet={onGreet} onSelect={press(onGreet)} />
        <Beam />
        {technologies.map((tech, index) => <TechnologyObject key={tech.id} tech={tech} index={index} layout={layout} still={still} label={!compact || tapped?.id === tech.id} onSelect={press(() => selectTechnology(tech))} onHover={hover} />)}
      </group>
    </>
  );
}

function ContextWatch({ onLost, onRestored }: { onLost: () => void; onRestored: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    canvas.addEventListener("webglcontextlost", lost);
    const restored = () => { onRestored(); invalidate(); };
    canvas.addEventListener("webglcontextrestored", restored);
    return () => { canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", restored); };
  }, [canvas, invalidate, onLost, onRestored]);
  return null;
}

export default function HeroScene(props: SceneProps) {
  const [drawn, setDrawn] = useState(false);
  const { onReady } = props;
  const ready = useMemo(() => () => { setDrawn(true); onReady(); }, [onReady]);
  return (
    <Canvas className="hero-canvas" aria-hidden="true" camera={{ position: [0, 0, 14], fov: FOV }} dpr={props.compact ? [1, 1.75] : [1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }} shadows={!props.compact}
      frameloop={props.paused && drawn ? "never" : props.still && drawn ? "demand" : "always"}>
      <ContextWatch onLost={props.onLost} onRestored={props.onRestored} />
      <Suspense fallback={null}><SceneContents {...props} onReady={ready} /></Suspense>
    </Canvas>
  );
}
