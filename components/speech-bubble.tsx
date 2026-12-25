"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "./language-provider";
import { speechMessages } from "@/content/speech";

// Typing by code unit splits emoji and Vietnamese accents into broken glyphs.
function graphemes(text: string) {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

export function SpeechBubble({ index, replay, paused, still, onNext, lines = speechMessages, announce = false }: {
  index: number;
  /** The lines to type, English, translated here. */
  lines?: readonly string[];
  /** Read each new line out politely instead of listing every line once. */
  announce?: boolean;
  /** Changes when the same line should be typed again. */
  replay: number;
  paused: boolean;
  /** Shows the whole line at once and stops advancing. */
  still: boolean;
  onNext: () => void;
}) {
  const { t } = useLanguage();
  const message = t(lines[index]);
  const line = `${replay}:${message}`;
  const [typed, setTyped] = useState({ line, count: 0 });
  const letters = useMemo(() => graphemes(message), [message]);
  const count = still ? letters.length : typed.line === line ? typed.count : 0;
  const length = letters.length;

  useEffect(() => {
    if (paused || still) return;
    const timer = count < length
      ? window.setTimeout(() => setTyped({ line, count: count + 1 }), 38)
      : window.setTimeout(onNext, 3200);
    return () => window.clearTimeout(timer);
  }, [paused, still, count, length, line, onNext]);

  return (
    <div className="speech-wrap">
      <div className="speech-bubble" aria-hidden="true">
        {/* The full line holds the size, so the bubble never jumps while typing. */}
        <span className="speech-size">{message}</span>
        <span className="speech-text">{letters.slice(0, count).join("")}{!still && <span className="speech-cursor" />}</span>
      </div>
      {announce ? <p className="sr-only" aria-live="polite">{message}</p> : <p className="sr-only">{lines.map(t).join(" ")}</p>}
    </div>
  );
}
