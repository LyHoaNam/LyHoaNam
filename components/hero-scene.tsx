"use client";

import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Html, Line, RoundedBox } from "@react-three/drei";
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DeveloperModel, type Greeting } from "./developer-model";
import * as THREE from "three";
import { technologies, type HighlightedTechnology } from "@/content/portfolio";

type SceneProps = {
  compact: boolean;
  paused: boolean;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
};

const COLORS = { screen: "#232a38" };
const SCREEN_POSITION: [number, number, number] = [2.6, 2.65, -0.1];
const ORBIT_CENTER: [number, number] = [SCREEN_POSITION[0], SCREEN_POSITION[1]];
const ORBIT_RADIUS: [number, number] = [2.5, 2];

function FloatingScreen({ onHover }: { onHover: (active: boolean) => void }) {
  const code = [[-0.28, 0.57, 1.08, "#5ea9e8"], [0.25, 0.37, 1.42, "#7bcf78"], [-0.05, 0.17, 0.85, "#f3ba51"], [0.38, -0.03, 1.34, "#f07867"], [0.03, -0.23, 1.72, "#4fc8e9"], [0.42, -0.43, 1.04, "#9d82e6"], [-0.02, -0.63, 1.46, "#7bcf78"], [0.23, -0.83, 1.2, "#eec94f"]] as const;
  return (
    <group name="FloatingScreen" onPointerEnter={(event) => { event.stopPropagation(); onHover(true); }} onPointerLeave={() => onHover(false)} position={SCREEN_POSITION} rotation={[0.05, -0.08, -0.035]} scale={.88}>
      <object3D name="FloatingScreenAnchor" position={[0, -1.08, 0]} />
      <RoundedBox args={[3.85, 2.25, 0.2]} radius={0.18} castShadow><meshStandardMaterial color="#777b89" roughness={0.3} metalness={0.18} /></RoundedBox>
      <RoundedBox args={[3.55, 1.95, 0.07]} radius={0.11} position={[0, 0, 0.13]}><meshStandardMaterial color={COLORS.screen} roughness={0.42} /></RoundedBox>
      <mesh position={[-1.31, -0.12, 0.18]}><planeGeometry args={[0.58, 1.47]} /><meshBasicMaterial color="#303849" /></mesh>
      {["#ee5d56", "#f0ba45", "#58c970"].map((color, index) => <mesh key={color} position={[-1.48 + index * 0.2, 0.78, 0.2]}><circleGeometry args={[0.065, 16]} /><meshBasicMaterial color={color} /></mesh>)}
      {Array.from({ length: 6 }, (_, index) => <group key={index} position={[-1.48, 0.47 - index * 0.23, 0.2]}><mesh><circleGeometry args={[0.05, 12]} /><meshBasicMaterial color={index % 2 ? "#f2c964" : "#a9b2c6"} /></mesh><mesh position={[0.24, 0, 0]}><planeGeometry args={[0.25 + (index % 3) * 0.08, 0.055]} /><meshBasicMaterial color="#737d90" /></mesh></group>)}
      <mesh position={[-0.94, -0.12, 0.2]}><planeGeometry args={[0.025, 1.5]} /><meshBasicMaterial color="#4a5365" /></mesh>
      {code.map(([x, y, width, color], index) => <RoundedBox key={index} args={[width, 0.075, 0.025]} radius={0.03} position={[x, y, 0.2]}><meshBasicMaterial color={color} /></RoundedBox>)}
    </group>
  );
}

function Beam() {
  const beam = useRef<THREE.Mesh>(null);
  const scratch = useMemo(() => ({ start: new THREE.Vector3(), end: new THREE.Vector3(), middle: new THREE.Vector3(), direction: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  useFrame(({ scene }) => {
    const start = scene.getObjectByName("LaptopScreenAnchor");
    const end = scene.getObjectByName("FloatingScreenAnchor");
    if (!beam.current?.parent || !start || !end) return;
    start.getWorldPosition(scratch.start); end.getWorldPosition(scratch.end);
    beam.current.parent.worldToLocal(scratch.start); beam.current.parent.worldToLocal(scratch.end);
    scratch.direction.subVectors(scratch.end, scratch.start);
    beam.current.position.copy(scratch.middle.addVectors(scratch.start, scratch.end).multiplyScalar(.5));
    beam.current.scale.set(1, scratch.direction.length(), 1);
    beam.current.quaternion.setFromUnitVectors(scratch.up, scratch.direction.normalize());
  });
  return <mesh ref={beam} renderOrder={20}>
    <cylinderGeometry args={[1.65, .13, 1, 32, 1, true]} />
    <shaderMaterial transparent depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide}
      vertexShader={`varying vec2 beamUv; void main() { beamUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
      fragmentShader={`varying vec2 beamUv; void main() { float edge = pow(sin(beamUv.x * 3.14159265), 2.0); float fade = sin(beamUv.y * 3.14159265); gl_FragColor = vec4(1.0, .76, .22, .28 * edge * fade); }`} />
  </mesh>;
}

function LogoText({ children }: { children: React.ReactNode }) {
  return <Html transform sprite center position={[0, 0, 0.22]} distanceFactor={6.7} style={{ pointerEvents: "none" }}><span className="tech-face-label">{children}</span></Html>;
}

function TechLogo({ id }: { id: string }) {
  const viteShape = useMemo(() => { const shape = new THREE.Shape(); shape.moveTo(-0.44, 0.58); shape.lineTo(0.42, 0.43); shape.lineTo(0.02, -0.58); shape.lineTo(-0.14, -0.09); shape.lineTo(-0.42, -0.18); shape.closePath(); return shape; }, []);
  const vueShape = useMemo(() => { const shape = new THREE.Shape(); shape.moveTo(-0.62, 0.48); shape.lineTo(0, -0.56); shape.lineTo(0.62, 0.48); shape.lineTo(0.29, 0.48); shape.lineTo(0, -0.05); shape.lineTo(-0.29, 0.48); shape.closePath(); return shape; }, []);
  if (id === "typescript") return <><RoundedBox args={[0.92, 0.92, 0.36]} radius={0.16} castShadow><meshStandardMaterial color="#1673df" roughness={0.3} metalness={0.08} /></RoundedBox><LogoText>TS</LogoText></>;
  if (id === "react") return <group>{[0, Math.PI / 3, -Math.PI / 3].map((rotation) => <mesh key={rotation} rotation={[0, 0, rotation]} scale={[1, 0.42, 1]}><torusGeometry args={[0.47, 0.055, 12, 36]} /><meshStandardMaterial color="#16b8e8" roughness={0.34} /></mesh>)}<mesh><sphereGeometry args={[0.13, 16, 12]} /><meshStandardMaterial color="#16b8e8" /></mesh></group>;
  if (id === "next") return <><mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.52, 0.52, 0.24, 32]} /><meshStandardMaterial color="#22242b" roughness={0.42} /></mesh><LogoText>N</LogoText></>;
  if (id === "vue") return <group><mesh position={[0, 0, 0.03]}><shapeGeometry args={[vueShape]} /><meshStandardMaterial color="#40bc83" side={THREE.DoubleSide} /></mesh><mesh position={[0, 0.21, 0.08]} scale={0.48}><shapeGeometry args={[vueShape]} /><meshStandardMaterial color="#2d5065" side={THREE.DoubleSide} /></mesh></group>;
  if (id === "nuxt") return <group>{[-0.28, 0, 0.28].map((x, index) => <mesh key={x} position={[x, index === 1 ? 0.08 : -0.02, index * 0.02]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.36, 0.75, 3]} /><meshStandardMaterial color={index === 1 ? "#00a86b" : "#00dc82"} roughness={0.36} /></mesh>)}</group>;
  if (id === "tailwind") return <group>{[[-0.18, 0.2], [0.2, 0.2], [-0.18, -0.2], [0.2, -0.2]].map(([x, y], index) => <mesh key={index} position={[x, y, 0]} rotation={[0, 0, Math.PI / 2 + (index % 2 ? -0.26 : 0.26)]} scale={[1, 1.4, 1]}><capsuleGeometry args={[0.11, 0.42, 8, 12]} /><meshStandardMaterial color="#28bde9" roughness={0.32} /></mesh>)}</group>;
  return <group><mesh rotation={[0, 0, -0.12]}><shapeGeometry args={[viteShape]} /><meshStandardMaterial color="#7353e8" side={THREE.DoubleSide} /></mesh><mesh position={[0.08, 0.08, 0.05]} rotation={[0, 0, -0.15]} scale={0.55}><shapeGeometry args={[viteShape]} /><meshStandardMaterial color="#ffd447" side={THREE.DoubleSide} /></mesh></group>;
}

const TECH_ORBIT_ANGLES: Record<string, number> = {
  vite: 155,
  nuxt: 116,
  vue: 76,
  tailwind: 24,
  next: -24,
  typescript: -67,
  react: -119,
};

function pointOnTechOrbit(angle: number): [number, number, number] {
  return [
    ORBIT_CENTER[0] + Math.cos(angle) * ORBIT_RADIUS[0],
    ORBIT_CENTER[1] + Math.sin(angle) * ORBIT_RADIUS[1],
    Math.sin(angle) * .3 + .12,
  ];
}

function TechnologyObject({ tech, index, paused, reducedMotion, onSelect, onHover }: { tech: HighlightedTechnology; index: number; paused: boolean; reducedMotion: boolean; onSelect: (id: string) => void; onHover: (active: boolean) => void }) {
  const group = useRef<THREE.Group>(null);
  const startAngle = THREE.MathUtils.degToRad(TECH_ORBIT_ANGLES[tech.id] ?? index * (360 / technologies.length));
  const anchor = pointOnTechOrbit(startAngle);
  const elapsed = useRef(0);
  const baseScale = tech.id === "tailwind" ? 0.82 : tech.id === "react" ? 0.86 : 0.76;
  useFrame((_, delta) => {
    if (!group.current || paused) return;
    if (!reducedMotion) elapsed.current += Math.min(delta, .05);
    const angle = startAngle + elapsed.current * .075;
    const [x, y, z] = pointOnTechOrbit(angle);
    const depth = Math.sin(angle) * .18;
    group.current.position.set(x, y, z + depth);
    group.current.rotation.y = reducedMotion ? -0.08 : Math.sin(elapsed.current * 0.45 + index) * 0.2;
    group.current.rotation.z = Math.sin(angle) * 0.06;
    group.current.scale.setScalar(baseScale * (1 + depth * 0.08));
  });
  return (
    <group ref={group} position={anchor} scale={baseScale}>
      <group onClick={(event) => { event.stopPropagation(); onSelect(tech.id); }} onPointerEnter={(event) => { event.stopPropagation(); onHover(true); }} onPointerLeave={() => onHover(false)}><TechLogo id={tech.id} /><mesh><sphereGeometry args={[0.78, 12, 10]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
      <Html center position={[0, -0.78, 0]} distanceFactor={7.6} style={{ pointerEvents: "none" }}><span className="scene-label">{tech.name}</span></Html>
    </group>
  );
}

function OrbitPaths({ compact }: { compact: boolean }) {
  if (compact) return null;
  return <group>{[0, 1, 2].map((ring) => { const points = Array.from({ length: 96 }, (_, index) => { const angle = (index / 95) * Math.PI * 2; return new THREE.Vector3(ORBIT_CENTER[0] + Math.cos(angle) * (ORBIT_RADIUS[0] + ring * .16), ORBIT_CENTER[1] + Math.sin(angle) * (ORBIT_RADIUS[1] + ring * .1), Math.sin(angle) * .3 - .12 - ring * .1); }); return <Line key={ring} points={points} color="#a9c0d2" opacity={0.24 - ring * 0.045} transparent lineWidth={0.72} />; })}{[[5.4, 3.4, 0.1], [4.9, 1, 0.35], [.55, 4.05, -0.2], [.2, 1.25, 0.2]].map((position, index) => <mesh key={index} position={position as [number, number, number]} rotation={[0.4, 0.5, index]}><dodecahedronGeometry args={[0.16 + (index % 2) * 0.05, 0]} /><meshStandardMaterial color={["#52c95d", "#f6b83f", "#58a5ee", "#38c5aa"][index]} roughness={0.35} /></mesh>)}</group>;
}

function SceneFraming({ compact }: { compact: boolean }) {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.fov = compact ? 54 : 47;
    const aspect = size.width / Math.max(size.height, 1);
    camera.position.x = .9;
    camera.position.z = Math.max(11.7, 8.9 / aspect / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, compact]);
  return null;
}

function SceneContents({ compact, paused, reducedMotion, onSelect, onReady }: SceneProps & { onReady: () => void }) {
  const presentation = useRef<THREE.Group>(null);
  const greeting = useRef<Greeting>({ request: () => {} });
  const drag = useRef({ pointer: -1, x: 0, y: 0, lastX: 0, lastY: 0, moved: false, cancelled: false });
  const target = useRef(new THREE.Vector2());
  const hovered = useRef<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hover = (id: string, active: boolean) => {
    clearTimeout(leaveTimer.current);
    if (active) {
      if (hovered.current !== id) { hovered.current = id; greeting.current.request(); }
    } else {
      leaveTimer.current = setTimeout(() => { hovered.current = null; }, 100);
    }
  };
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  const select = (id: string) => { if (!drag.current.moved && !drag.current.cancelled) onSelect(id); };
  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false, cancelled: false };
    (event.target as Element).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const state = drag.current;
    if (state.pointer !== event.pointerId || state.cancelled) return;
    const dx = event.clientX - state.x, dy = event.clientY - state.y;
    if (!state.moved && Math.hypot(dx, dy) < 7) return;
    if (!state.moved && event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
      state.cancelled = true; (event.target as Element).releasePointerCapture(event.pointerId); return;
    }
    state.moved = true;
    target.current.y = THREE.MathUtils.clamp(target.current.y + (event.clientX - state.lastX) * .006, compact ? -.5 : -1.65, compact ? .5 : 1.65);
    target.current.x = THREE.MathUtils.clamp(target.current.x + (event.clientY - state.lastY) * .0025, -.14, .12);
    state.lastX = event.clientX; state.lastY = event.clientY;
  };
  const release = (event: ThreeEvent<PointerEvent>) => {
    if (drag.current.pointer !== event.pointerId) return;
    drag.current.pointer = -1;
    (event.target as Element).releasePointerCapture(event.pointerId);
  };
  useFrame((_, delta) => {
    if (!presentation.current || paused) return;
    const step = Math.min(delta, .05);
    presentation.current.rotation.x = THREE.MathUtils.damp(presentation.current.rotation.x, target.current.x, 12, step);
    presentation.current.rotation.y = THREE.MathUtils.damp(presentation.current.rotation.y, target.current.y, 12, step);
  });
  const reset = () => { target.current.set(0, 0); drag.current.moved = false; drag.current.cancelled = false; };
  return (
    <>
      <SceneFraming compact={compact} />
      <ambientLight intensity={.65} />
      <hemisphereLight color="#fffaf0" groundColor="#b3bbc7" intensity={1.1} />
      <directionalLight position={[-4, 7, 7]} intensity={2.3} color="#fff0de" castShadow={!compact} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-.0005} />
      <directionalLight position={[5, 1, 5]} intensity={.8} color="#d9e9ff" />
      <directionalLight position={[0, 5, -4]} intensity={1.5} color="#fff0df" />
      <group ref={presentation} scale={compact ? .78 : .88} position={[compact ? .18 : .15, -.08, 0]}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release}
        onPointerCancel={(event) => { drag.current.cancelled = true; release(event); }}>
        <Beam /><OrbitPaths compact={compact} /><FloatingScreen onHover={(active) => hover("screen", active)} />
        <DeveloperModel paused={paused} reducedMotion={reducedMotion} greeting={greeting} onReady={onReady} onHover={(active) => hover("character", active)} onSelect={() => select("character")} />
        {technologies.map((tech, index) => <TechnologyObject key={tech.id} tech={tech} index={index} paused={paused} reducedMotion={reducedMotion} onSelect={select} onHover={(active) => hover(tech.id, active)} />)}
        {!compact && <ContactShadows frames={1} position={[-1.5, -4.05, .4]} opacity={.18} scale={7} blur={3.5} far={3} />}
      </group>
      <Html fullscreen style={{ pointerEvents: "none" }}><button className="wave-control" type="button" onClick={() => greeting.current.request()} style={{ pointerEvents: "auto" }} disabled={reducedMotion}>Say hello 👋</button><button className="reset-view" type="button" onClick={reset} style={{ pointerEvents: "auto" }}>Reset view</button></Html>
    </>
  );
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function HeroScene(props: SceneProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const ready = useCallback(() => setStatus("ready"), []);
  const failed = useCallback(() => setStatus("failed"), []);
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = window.setTimeout(failed, 15000);
    return () => window.clearTimeout(timeout);
  }, [status, failed]);
  if (status === "failed") return <div className="scene-fallback" role="status"><p>The 3D workspace couldn’t load. You can still explore every skill using the portfolio controls.</p></div>;
  return <>
    {status === "loading" && <div className="scene-loading" role="status">Preparing the interactive workspace…</div>}
    <SceneBoundary onError={failed}>
      <Canvas className="hero-canvas" camera={{ position: [0, .75, 11.7], fov: props.compact ? 54 : 47 }} dpr={props.compact ? [1, 1.5] : [1, 1.65]} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }} shadows={!props.compact} frameloop={props.paused && status === "ready" ? "never" : "always"} fallback={<div className="scene-fallback">The interactive scene is unavailable. All portfolio content remains accessible.</div>}>
        <Suspense fallback={null}><SceneContents {...props} onReady={ready} /></Suspense>
      </Canvas>
    </SceneBoundary>
  </>;
}
