"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLanguage } from "./language-provider";
import { SpeechBubble } from "./speech-bubble";
import { idleControls } from "./character-controls";
import { settled, type FloatPhase } from "./float-phase";
import type { Approach, SeatedFraction } from "./floating-scene";
import type { CharacterView } from "./character-frame";
import "@/app/floating.css";

const FloatingScene = dynamic(() => import("./floating-scene"), { ssr: false });
// Going out lasts as long as StandUp in public/models/developer.glb and coming back as long as SitDown, so the flight and
// the body finish together. It leaves the chair's place when the laptop leaves its hands.
const CLIP = { out: 2.15, back: 1.25 };
const TAKE_OFF = 1.2;
const BUBBLE_MS = 5000;

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** How far the stage is moved and scaled from its resting place in the corner. */
type Offset = { x: number; y: number; scale: number };
type Flight = {
  /** Which clip the body plays; a flight that turns around plays the same one backwards. */
  route: keyof typeof CLIP;
  /** Seconds into that clip. */
  time: number;
  toChair: boolean;
  /** The offset at the chair. Going out it stays where the flight began; coming back it follows the chair. */
  start: Offset;
  /** After turning back in mid-air: the way from the chair's real place to `start`, closed by the time it lands. */
  drift: Offset & { from: number };
  view: CharacterView;
  seat: DOMRect;
  /** Settles the flight; null once it has ended. */
  done: ((finished: boolean) => void) | null;
};

/** The offset that puts the stage's seated character over `target`. */
function offsetTo(home: DOMRect, fraction: SeatedFraction, target: DOMRect): Offset {
  const scale = target.height / fraction.height / home.height;
  return { x: target.left - fraction.left * home.width * scale - home.left, y: target.top - fraction.top * home.height * scale - home.top, scale };
}
const placed = (home: DOMRect, { x, y, scale }: Offset) => new DOMRect(home.left + x, home.top + y, home.width * scale, home.height * scale);
/** What is left of the way to the chair, 0 to 1, in the clip's own time. */
const left = ({ route, time }: Flight) => route === "out" ? time / CLIP.out : 1 - time / CLIP.back;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const nearChair = ({ route, time }: Flight) => route === "out" ? 1 - ease(Math.max(0, time - TAKE_OFF) / (CLIP.out - TAKE_OFF)) : ease(time / CLIP.back);
const restingDpr = () => Math.min(2, window.devicePixelRatio || 1);

export function FloatingCharacter({ phase, startRect, heroView, paused, still, reducedMotion, hidden, manualPaused, line, lines, onSettled, onEmptyHanded, onPauseToggle, onHome }: {
  phase: FloatPhase;
  /** Where the seated character is in the hero right now, or null if unknown. */
  startRect: () => DOMRect | null;
  /** How the hero sees the character right now. */
  heroView: () => CharacterView | null;
  paused: boolean;
  /** Reduced motion or the visitor's pause: show a still image. */
  still: boolean;
  reducedMotion: boolean;
  /** The skills drawer is open. */
  hidden: boolean;
  manualPaused: boolean;
  line: number;
  lines: readonly string[];
  onSettled: (phase: FloatPhase) => void;
  /** Just before it settles in the chair with nothing in its hands. */
  onEmptyHanded: () => void;
  onPauseToggle: () => void;
  onHome: () => void;
}) {
  const { t } = useLanguage();
  const controls = useMemo(idleControls, []);
  const stage = useRef<HTMLDivElement>(null);
  const flight = useRef<Flight | null>(null);
  const fraction = useRef<SeatedFraction | null>(null);
  /** Where the chair is now, as an offset of the stage, with the hero's view of it. */
  const chair = useCallback(() => {
    const target = startRect(), view = heroView(), home = stage.current?.parentElement?.getBoundingClientRect();
    if (!target || !view || !home || !fraction.current) return null;
    const start = offsetTo(home, fraction.current, target);
    return { start, view, seat: placed(home, start) };
  }, [startRect, heroView]);
  // Called by the scene before each frame it draws, so place, camera and body always belong to the same moment.
  const fly = useCallback((delta: number): Approach | null => {
    const state = flight.current, element = stage.current;
    if (!state || !element) return null;
    if (state.done) state.time = Math.min(CLIP[state.route], Math.max(0, state.time + ((state.route === "back") === state.toChair ? 1 : -1) * Math.min(delta, .05)));
    const live = chair();
    if (state.toChair && live) {
      const { drift } = state, rest = drift.from ? ease(Math.min(1, left(state) / drift.from)) : 0;
      state.view = live.view;
      state.seat = live.seat;
      state.start = { x: live.start.x + drift.x * rest, y: live.start.y + drift.y * rest, scale: live.start.scale + drift.scale * rest };
    }
    const near = nearChair(state);
    const now = { x: state.start.x * near, y: state.start.y * near, scale: 1 + (state.start.scale - 1) * near };
    element.style.transform = near > 0 ? `translate(${now.x}px, ${now.y}px) scale(${now.scale})` : "";
    if (state.done && left(state) === (state.toChair ? 0 : 1)) {
      const { done } = state;
      state.done = null;
      done(true);
    }
    const home = element.parentElement!.getBoundingClientRect();
    return { view: state.view, seat: state.seat, near, start: placed(home, state.start), stage: placed(home, now) };
  }, [chair]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dpr, setDpr] = useState(1);
  const [arrived, setArrived] = useState(0);
  // The bubble sits over the page, so it shows a new line for a few seconds and then gets out of the way.
  const [talking, setTalking] = useState(false);
  useEffect(() => { setDpr(restingDpr()); }, []);
  useEffect(() => {
    if (phase !== "floating") return;
    setTalking(true);
    const quiet = window.setTimeout(() => setTalking(false), BUBBLE_MS);
    return () => window.clearTimeout(quiet);
  }, [phase, line, arrived]);
  const onReady = useCallback((value: SeatedFraction) => { fraction.current = value; setReady(true); }, []);
  const onFailed = useCallback(() => setFailed(true), []);
  const moving = phase === "leaving" || phase === "returning";
  const shown = phase !== "seated" || moving;

  useEffect(() => {
    if (!ready || failed) return;
    let current = true;
    const finish = (finished: boolean, to: FloatPhase) => {
      if (!current || !finished) return;
      // It sat down without a laptop, so the hero's character takes a new one.
      if (to === "returning" && flight.current?.route === "back") onEmptyHanded();
      onSettled(settled(to));
      if (to === "leaving") {
        setDpr(restingDpr());
        // Once per trip down the page: a wink and a wave from the corner.
        controls.wink("L");
        controls.greet();
        setArrived((value) => value + 1);
      }
    };
    if (phase === "floating" && !(flight.current && left(flight.current) === 1)) {
      // Skipped the hero, or reduced motion: already standing in the corner.
      flight.current = null;
      if (stage.current) stage.current.style.transform = "";
      controls.standUp(true);
      return () => { current = false; };
    }
    if (phase === "seated") {
      controls.sitDown(true);
      return () => { current = false; };
    }
    if (!moving) return () => { current = false; };
    const toChair = phase === "returning";
    const now = chair();
    if (!now) {
      finish(true, phase);
      return () => { current = false; };
    }
    const running = flight.current?.done ? flight.current : null;
    if (running) {
      // Scrolled back mid-flight: the same flight turns around from where it is.
      running.done?.(false);
      running.toChair = toChair;
      if (toChair) running.drift = { x: running.start.x - now.start.x, y: running.start.y - now.start.y, scale: running.start.scale - now.start.scale, from: left(running) };
    } else {
      flight.current = { ...now, route: toChair ? "back" : "out", time: 0, toChair, drift: { x: 0, y: 0, scale: 0, from: 0 }, done: null };
      // As sharp as the hero while it is large, within what a small graphics chip can fill.
      const canvas = stage.current?.querySelector<HTMLElement>(".floating-canvas"), area = canvas ? canvas.offsetWidth * canvas.offsetHeight : 1;
      setDpr(Math.min(restingDpr() * now.start.scale, Math.sqrt(4.5e6 / area)));
    }
    const flown = new Promise<boolean>((resolve) => { flight.current!.done = resolve; });
    const move = phase === "leaving" ? controls.standUp() : controls.sitDown();
    Promise.all([move, flown]).then(([moved, arrived]) => finish(moved && arrived, phase));
    return () => { current = false; };
  }, [phase, ready, failed, moving, controls, chair, onSettled, onEmptyHanded]);

  if (failed) return null;
  const frameloop = !shown || hidden || paused ? "never" : still && !moving ? "demand" : "always";
  return (
    <div className="floating" data-phase={phase} hidden={hidden} aria-hidden={!shown || moving}>
      <div className="floating-stage" ref={stage}>
        <button className="floating-character" type="button" tabIndex={shown && !moving ? 0 : -1}
          aria-label={t("Nam, floating. Say hello and go back to the top")} title={t("Back to top")}
          onClick={() => { controls.greet(); onHome(); }}>
          <SceneBoundary onError={onFailed}>
            <FloatingScene fly={fly} controls={controls} frameloop={frameloop} dpr={dpr} still={still && !moving} reducedMotion={reducedMotion} onReady={onReady} onFailed={onFailed} />
          </SceneBoundary>
        </button>
      </div>
      {phase === "floating" && <div className={talking ? "floating-speech" : "floating-speech is-quiet"}>
        <SpeechBubble index={line} replay={arrived} lines={lines} paused={paused} still={still} onNext={noop} announce />
      </div>}
      {phase === "floating" && !reducedMotion && <button className="stage-button floating-pause" type="button" onClick={onPauseToggle}
        aria-label={manualPaused ? t("Resume animation") : t("Pause animation")} title={manualPaused ? t("Resume animation") : t("Pause animation")}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{manualPaused ? <path d="M7 4.5v15l12.5-7.5z" /> : <path d="M6 5h4.2v14H6zM13.8 5H18v14h-4.2z" />}</svg>
      </button>}
    </div>
  );
}

function noop() {}
