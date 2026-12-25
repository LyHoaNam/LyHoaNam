"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLanguage } from "./language-provider";
import { SpeechBubble } from "./speech-bubble";
import { idleControls } from "./character-controls";
import { settled, type FloatPhase } from "./float-phase";
import type { SeatedFraction } from "./floating-scene";
import "@/app/floating.css";

const FloatingScene = dynamic(() => import("./floating-scene"), { ssr: false });
// The length of StandUp in public/models/developer.glb, so the flight and the legs finish together.
const FLIGHT = 1400;
const EASING = "cubic-bezier(.45, 0, .2, 1)";
const BUBBLE_MS = 5000;

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The transform that puts the stage's seated character over `target`, from its resting place `home` in the corner. */
function startTransform(home: DOMRect, fraction: SeatedFraction, target: DOMRect) {
  const height = target.height / fraction.height;
  const scale = height / home.height;
  const width = home.width * scale;
  const x = target.left - fraction.left * width - home.left;
  const y = target.top - fraction.top * height - home.top;
  return { transform: `translate(${x}px, ${y}px) scale(${scale})`, scale };
}

export function FloatingCharacter({ phase, startRect, paused, still, reducedMotion, hidden, manualPaused, line, lines, onSettled, onPauseToggle, onHome }: {
  phase: FloatPhase;
  /** Where the seated character is in the hero right now, or null if unknown. */
  startRect: () => DOMRect | null;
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
  onPauseToggle: () => void;
  onHome: () => void;
}) {
  const { t } = useLanguage();
  const controls = useMemo(idleControls, []);
  const stage = useRef<HTMLDivElement>(null);
  const flight = useRef<Animation | null>(null);
  const flightToCorner = useRef(true);
  const fraction = useRef<SeatedFraction | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dpr, setDpr] = useState(1);
  const [arrived, setArrived] = useState(0);
  // The bubble sits over the page, so it shows a new line for a few seconds and then gets out of the way.
  const [talking, setTalking] = useState(false);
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
    const element = stage.current;
    const finish = (finished: boolean, to: FloatPhase) => {
      if (!current || !finished) return;
      setDpr(1);
      onSettled(settled(to));
      if (to === "leaving") {
        // Once per trip down the page: a wink and a wave from the corner.
        controls.wink("L");
        controls.greet();
        setArrived((value) => value + 1);
      }
    };
    if (phase === "floating" && !flight.current) {
      // Skipped the hero, or reduced motion: already standing in the corner.
      controls.standUp(true);
      return () => { current = false; };
    }
    if (phase === "seated") {
      controls.sitDown(true);
      return () => { current = false; };
    }
    if (!moving || !element || !fraction.current) return () => { current = false; };
    const target = startRect();
    const running = flight.current && flight.current.playState === "running" ? flight.current : null;
    let animation: Animation;
    if (running) {
      // Scrolled back mid-flight: the same flight turns around from where it is. Its keyframes run hero → corner
      // when it began as a departure, corner → hero when it began as a return.
      running.playbackRate = (phase === "leaving") === flightToCorner.current ? 1 : -1;
      animation = running;
    } else if (target) {
      // The corner box itself never moves; the stage inside it flies.
      const start = startTransform(element.parentElement!.getBoundingClientRect(), fraction.current, target);
      setDpr(Math.min(3, (window.devicePixelRatio || 1) * start.scale));
      const frames = [{ transform: start.transform }, { transform: "none" }];
      flight.current?.cancel();
      // Held at the end, so a return does not snap back to the corner before the stage hides.
      animation = element.animate(phase === "leaving" ? frames : frames.reverse(), { duration: FLIGHT, easing: EASING, fill: "forwards" });
      flightToCorner.current = phase === "leaving";
      flight.current = animation;
    } else {
      finish(true, phase);
      return () => { current = false; };
    }
    const move = phase === "leaving" ? controls.standUp() : controls.sitDown();
    Promise.all([move, animation.finished.then(() => true, () => false)]).then(([done, flown]) => {
      if (flight.current === animation && animation.playState === "finished") flight.current = null;
      finish(done && flown, phase);
    });
    return () => { current = false; };
  }, [phase, ready, failed, moving, controls, startRect, onSettled]);

  if (failed) return null;
  const frameloop = !shown || hidden || paused ? "never" : still && !moving ? "demand" : "always";
  return (
    <div className="floating" data-phase={phase} hidden={hidden} aria-hidden={!shown || moving}>
      <div className="floating-stage" ref={stage}>
        <button className="floating-character" type="button" tabIndex={shown && !moving ? 0 : -1}
          aria-label={t("Nam, floating. Say hello and go back to the top")} title={t("Back to top")}
          onClick={() => { controls.greet(); onHome(); }}>
          <SceneBoundary onError={onFailed}>
            <FloatingScene controls={controls} frameloop={frameloop} dpr={dpr} still={still} reducedMotion={reducedMotion} onReady={onReady} onFailed={onFailed} />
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
