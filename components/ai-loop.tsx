"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { agentTeam } from "@/content/portfolio";
import { Icon } from "./icons";
import { useLanguage } from "./language-provider";

// Milliseconds per step, 8.9 s per round. `data-at` names the steps in which an element is busy.
const steps = [1000, 1050, 1000, 1000, 900, 800, 1150, 240, 1000, 760];
const rounds = 2;
type Control = "Pause" | "Play" | "Replay";

// Writes the progress to data attributes; React only hears about the button, so a language switch cannot disturb a round.
// data-s: wait, go, done, or absent at rest. data-loop: rest, playing, held (button) or away (off-screen, hidden tab).
function runLoop(root: HTMLElement, onControl: (control: Control | null) => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const parts = Array.from(root.querySelectorAll<HTMLElement>("[data-at]"), (element) => ({ element, at: element.dataset.at!.split(" ").map(Number) }));
  let step = 0;
  let round = 0;
  let timer = 0;
  let startedAt = 0;
  let left = 0;
  let shown = 0; // visible share of the diagram
  let enough = 1; // share it takes to start by itself
  let asked = false; // started by the button, so any visible part will do
  let held = false;
  let finished = false;

  const paint = () => {
    for (const { element, at } of parts) {
      if (step) element.dataset.s = at.includes(step) ? "go" : step < at[0] ? "wait" : "done";
      else delete element.dataset.s;
    }
  };
  const wait = () => {
    startedAt = performance.now();
    timer = window.setTimeout(next, left);
  };
  const next = () => {
    timer = 0;
    if (step === steps.length) {
      step = 0;
      round += 1;
    }
    if (round === rounds) {
      finished = true;
      paint();
      sync();
      return;
    }
    step += 1;
    left = steps[step - 1];
    paint();
    wait();
  };
  // The only place that starts or stops time. A resumed step continues with the time it had left.
  const sync = () => {
    if (!shown) asked = false;
    const run = shown > 0 && (asked || shown >= enough) && !document.hidden && !held && !finished && !reduced.matches;
    if (!run && timer) {
      window.clearTimeout(timer);
      timer = 0;
      left -= performance.now() - startedAt;
    }
    if (reduced.matches) {
      step = round = 0;
      held = false;
      finished = true;
      paint();
    }
    root.dataset.loop = finished ? "rest" : held ? "held" : run ? "playing" : "away";
    onControl(reduced.matches ? null : finished ? "Replay" : run ? "Pause" : "Play");
    if (run && !timer) {
      if (step) wait();
      else next();
    }
  };
  // Pauses what is moving, starts what is not.
  const toggle = () => {
    if (finished) {
      finished = false;
      round = 0;
    } else held = timer > 0;
    asked = !held;
    sync();
  };

  // Plays while 55% of the diagram is visible, or 55% of the screen when the diagram is taller than that.
  let visibility: IntersectionObserver | undefined;
  const resize = new ResizeObserver(() => {
    visibility?.disconnect();
    enough = Math.min(0.55, (0.55 * window.innerHeight) / root.offsetHeight);
    visibility = new IntersectionObserver((entries) => {
      // Entries can arrive in batches after a jump; only the newest one counts.
      shown = entries[entries.length - 1].intersectionRatio;
      sync();
    }, { threshold: [0, enough] });
    visibility.observe(root);
  });
  resize.observe(root);
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
  return {
    toggle,
    stop: () => {
      window.clearTimeout(timer);
      resize.disconnect();
      visibility?.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      step = 0;
      paint();
    },
  };
}

type NoteKind = "finding" | "question" | "task" | "checked";
const noteIcon = { finding: "note", question: "question", task: "note", checked: "check" } as const;

function Note({ kind, className = "", ...rest }: { kind: NoteKind; className?: string; style?: CSSProperties; "data-at"?: string }) {
  return <span className={`note ${kind} ${className}`} {...rest}><Icon name={noteIcon[kind]} /></span>;
}

// A line with a note that travels along it. `style` sets the timing variables --wait, --dur, --ease and --tone.
function Track({ className, at, kind, style }: { className: string; at: string; kind: NoteKind; style?: Record<`--${string}`, string> }) {
  return <span className={`track ${className}`} data-at={at} style={style as CSSProperties}><span className="lane"><span className="run"><Note kind={kind} /></span></span></span>;
}

// The number of a gate, at the place where it stands in the diagram and in the list below it.
export function Gate({ number }: { number: number }) {
  const { t } = useLanguage();
  return <span className="gate"><span aria-hidden="true">{number}</span><span className="sr-only">{t(`Gate ${number}`)} </span></span>;
}

const findings = agentTeam.reviewers.map((reviewer, index) => ({
  kind: index === agentTeam.reviewers.length - 1 ? "question" as const : "finding" as const,
  style: { "--wait": `${index * 130}ms` },
}));
// One note crosses the three pieces of the return line without stopping at the corners.
const returnTiming = [
  { "--dur": "240ms", "--ease": "cubic-bezier(.5, 0, 1, 1)", "--tone": "var(--mint-deep)" },
  { "--dur": "1000ms", "--ease": "linear", "--tone": "var(--mint-deep)" },
  { "--dur": "300ms", "--ease": "cubic-bezier(0, 0, .5, 1)", "--tone": "var(--mint-deep)" },
];

function ReturnLine({ className, directions }: { className: string; directions: string[] }) {
  return (
    <span className={className}>
      {directions.map((direction, index) => <Track key={direction} className={`${direction} red ${index === 2 ? "head" : ""}`} at={String(8 + index)} kind="checked" style={returnTiming[index]} />)}
    </span>
  );
}

export function AiLoop() {
  const { t } = useLanguage();
  const rootRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<() => void>(undefined);
  const [control, setControl] = useState<Control | null>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const { toggle, stop } = runLoop(rootRef.current, setControl);
    toggleRef.current = toggle;
    return stop;
  }, []);

  return (
    <figure className="review-loop" aria-labelledby="loop-caption" ref={rootRef}>
      <figcaption className="loop-bar">
        <span id="loop-caption">{t("How the agents work together")}</span>
        <button className="loop-toggle" type="button" hidden={!control} onClick={() => toggleRef.current?.()}>{control && t(control)}</button>
      </figcaption>
      <div className="loop-flow">
        <div className="station loop-reviewers" data-at="1 10">
          <h4>{t("AI reviewers")} <Gate number={2} /></h4>
          <ul>
            {agentTeam.reviewers.map((reviewer, index) => (
              <li key={reviewer.role} data-at="1" style={{ "--i": index } as CSSProperties}>
                <strong>{t(reviewer.role)}</strong><span>{t(reviewer.question)}</span>
                <span className="link-out" aria-hidden="true"><Track className="right head" at="2" {...findings[index]} /></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="links links-find" aria-hidden="true">
          <span className="narrow">{findings.map((finding, index) => <Track key={index} className="down head" at="2" {...finding} />)}</span>
        </div>
        <div className="station loop-lead" data-at="3">
          <h4>{t("Lead agent")} <Gate number={1} /></h4><p>{t("Settles disagreements, records why")}</p>
          <div className="pins" data-at="3" aria-hidden="true">
            <Note kind="task" style={{ "--i": 0 } as CSSProperties} />
            <Note kind="task" style={{ "--i": 1 } as CSSProperties} />
            <Note kind="question" className="open" data-at="3" style={{ "--i": 2 } as CSSProperties} />
            <Note kind="checked" className="answer" data-at="5" />
          </div>
        </div>
        <div className="links links-ask" aria-hidden="true">
          <Track className="down head" at="4" kind="question" />
          <Track className="up head" at="5" kind="checked" style={{ "--wait": "120ms", "--dur": "640ms", "--tone": "var(--mint-deep)" }} />
        </div>
        {/* One question goes back answered. Another stays here at all times, because some are still open:
            remove that note only when every question to the owner has an answer. */}
        <div className="loop-owner" data-at="4 5">
          <b aria-hidden="true">NH<Note kind="question" /></b>
          <p><strong>{t("Me")} <Gate number={4} /></strong>{t("I answer open questions and can overrule the agents")}</p>
        </div>
        <div className="links links-task" aria-hidden="true">
          <span className="wide"><Track className="right head" at="6" kind="task" /></span>
          <span className="narrow"><Track className="down head" at="6" kind="task" /></span>
        </div>
        <div className="station loop-build" data-at="7">
          <h4>{t("Builder agents")}</h4><p>{t("Design, page, 3D character")}</p>
          <div className="proof" data-at="7" aria-hidden="true"><Note kind="checked" /></div>
        </div>
        <div className="links links-return" aria-hidden="true">
          <ReturnLine className="wide" directions={["up", "left", "down"]} />
          <ReturnLine className="narrow" directions={["right", "up", "left"]} />
        </div>
        <p className="loop-return"><Gate number={3} /> {t("Independent check")}</p>
      </div>
    </figure>
  );
}
