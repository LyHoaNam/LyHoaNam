"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useLanguage } from "./language-provider";
import { SpeechBubble } from "./speech-bubble";
import type { StageControls } from "./hero-scene";
import { idleControls } from "./character-controls";
import { speechMessages } from "@/content/speech";
import "@/app/scene.css";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });
const STAGE_ID = "hero-stage";
const LOAD_TIMEOUT = 15000;

type Status = "loading" | "ready" | "failed" | "lost";

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function supportsWebGL() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch { return false; }
}

export function CharacterStage({ paused, reducedMotion, onOpenSkills, characterHidden = false, controlsRef, manualPaused, onPauseToggle }: {
  paused: boolean;
  /** The visitor's pause, shared with the floating character. */
  manualPaused: boolean;
  onPauseToggle: () => void;
  /** The floating character has the body. */
  characterHidden?: boolean;
  /** Filled with the stage's controls, for the floating character to take over from. */
  controlsRef?: { current: StageControls | null };
  reducedMotion: boolean;
  onOpenSkills: (groupId?: string, triggerId?: string) => void;
}) {
  const { t } = useLanguage();
  const stage = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [supported, setSupported] = useState(false);
  const [speech, setSpeech] = useState({ index: 0, replay: 0 });
  const controls = useMemo<StageControls>(() => ({ ...idleControls(), characterRect: () => null, characterView: () => null, yaw: 0, pitch: 0, limit: .5, moved: false, invalidate: () => {} }), []);
  useEffect(() => {
    if (!controlsRef) return;
    controlsRef.current = controls;
    return () => { controlsRef.current = null; };
  }, [controls, controlsRef]);
  const drag = useRef({ pointer: -1, x: 0, y: 0, lastX: 0, lastY: 0 });
  const still = reducedMotion || manualPaused;
  const live = status === "ready" || status === "loading";

  useEffect(() => {
    if (supportsWebGL()) setSupported(true); else setStatus("failed");
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 480));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = window.setTimeout(() => setStatus("failed"), LOAD_TIMEOUT);
    return () => window.clearTimeout(timeout);
  }, [status]);

  const ready = useCallback(() => setStatus("ready"), []);
  const failed = useCallback(() => setStatus("failed"), []);
  const lost = useCallback(() => setStatus("lost"), []);
  // three.js uploads everything again on the next frame, so the same canvas can go on.
  const restored = useCallback(() => setStatus("ready"), []);

  const next = useCallback(() => setSpeech(({ index, replay }) => ({ index: (index + 1) % speechMessages.length, replay })), []);
  const greet = useCallback(() => {
    if (still || !live) { next(); return; }
    controls.greet();
    setSpeech(({ replay }) => ({ index: 0, replay: replay + 1 }));
  }, [controls, still, live, next]);
  const openSkills = useCallback((groupId?: string) => onOpenSkills(groupId, STAGE_ID), [onOpenSkills]);
  const reset = () => { controls.yaw = 0; controls.pitch = 0; controls.invalidate(); };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    controls.moved = false;
    if (!event.isPrimary || event.button !== 0 || !live || (event.target as Element).closest("button")) return;
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (state.pointer !== event.pointerId) return;
    if (!controls.moved) {
      if (Math.hypot(event.clientX - state.x, event.clientY - state.y) < 7) return;
      controls.moved = true;
      stage.current?.setPointerCapture(event.pointerId);
      stage.current?.classList.add("is-dragging");
    }
    controls.yaw = Math.min(controls.limit, Math.max(-controls.limit, controls.yaw + (event.clientX - state.lastX) * .005));
    controls.pitch = Math.min(.06, Math.max(-.05, controls.pitch + (event.clientY - state.lastY) * .0015));
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    controls.invalidate();
  };
  const endDrag = () => {
    drag.current.pointer = -1;
    stage.current?.classList.remove("is-dragging");
  };

  return (
    <div ref={stage} id={STAGE_ID} className="hero-stage" role="group" tabIndex={-1} data-status={status}
      aria-label={t("Interactive 3D illustration")} aria-describedby="hero-stage-description"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
      <div className="stage-frame">
        <p className="sr-only" id="hero-stage-description">{t("A cartoon of Nam with glasses works on a laptop. A screen beside Nam shows the loop plan, build, check, ship, with technology logos around it. Drag to rotate.")}</p>
        {/* Decorative: the description above covers it. Shown until the scene draws, and whenever it cannot. */}
        <img className="scene-poster" src="/models/developer-poster.webp" alt="" width={720} height={900} draggable={false} fetchPriority="high" />
        {supported && status !== "failed" && <SceneBoundary onError={failed}>
          <HeroScene compact={compact} characterHidden={characterHidden} paused={paused || status === "lost"} still={still} reducedMotion={reducedMotion} controls={controls}
            onReady={ready} onLost={lost} onRestored={restored} onGreet={greet} onOpenSkills={openSkills} />
        </SceneBoundary>}
        {/* The floating character talks for itself while it has the body. */}
        {!characterHidden && <SpeechBubble index={speech.index} replay={speech.replay} paused={paused} still={still} onNext={next} />}
        <div className="stage-controls">
          <button className="stage-button wave-control" type="button" onClick={greet} aria-label={t("Say hello")} title={t("Say hello")}><span aria-hidden="true">👋</span></button>
          {!reducedMotion && <button className="stage-button speech-toggle" type="button" onClick={onPauseToggle} aria-label={manualPaused ? t("Resume animation") : t("Pause animation")} title={manualPaused ? t("Resume animation") : t("Pause animation")}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{manualPaused ? <path d="M7 4.5v15l12.5-7.5z" /> : <path d="M6 5h4.2v14H6zM13.8 5H18v14h-4.2z" />}</svg>
          </button>}
          {live && <button className="stage-button reset-view" type="button" onClick={reset} aria-label={t("Reset view")} title={t("Reset view")}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5v5h5M4.6 10A8 8 0 1 1 4 13.5" /></svg>
          </button>}
        </div>
      </div>
      {live && <p className="stage-hint" aria-hidden="true">{t("Tap a logo for skills · Drag to rotate")}</p>}
    </div>
  );
}
