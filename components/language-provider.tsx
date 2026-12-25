"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { vi } from "@/content/i18n/vi";
import { siteTitle } from "@/content/site";

export type Locale = "en" | "vi";
const storageKey = "portfolio-language";
const translate = (locale: Locale, text: string) => locale === "vi" ? vi[text] ?? text : text;
const LanguageContext = createContext({
  locale: "en" as Locale,
  setLocale: (_locale: Locale) => {},
  t: (text: string) => text,
});

// Keeps the target at the top while the page settles, until the visitor acts.
function holdInView(target: HTMLElement) {
  const observer = new ResizeObserver(() => target.scrollIntoView({ behavior: "instant" }));
  const events = ["wheel", "touchstart", "pointerdown", "keydown"];
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    events.forEach((type) => window.removeEventListener(type, stop));
  };
  const timer = window.setTimeout(stop, 3000);
  events.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  observer.observe(document.body);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>("en");
  const restored = useRef(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "vi") { restored.current = true; updateLocale(saved); }
    } catch { /* Language switching also works when storage is unavailable. */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    if (locale === "vi" && restored.current) {
      restored.current = false;
      // The browser jumped to the link's target in the English layout. Vietnamese text and its fonts move it again.
      // A reload keeps its own position.
      const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      const target = document.getElementById(window.location.hash.slice(1));
      if (target && entry?.type === "navigate") holdInView(target);
    }
    const title = translate(locale, siteTitle);
    const applyTitle = () => { if (document.title !== title) document.title = title; };
    applyTitle();
    // Next.js commits its English <title> again after hydration, which would undo a restored Vietnamese title.
    const observer = new MutationObserver(applyTitle);
    [document.head, document.querySelector("title")].forEach((node) => node && observer.observe(node, { childList: true, characterData: true, subtree: node !== document.head }));
    return () => observer.disconnect();
  }, [locale]);
  const setLocale = (next: Locale) => {
    updateLocale(next);
    try { localStorage.setItem(storageKey, next); } catch { /* Keep the selection for this visit. */ }
  };
  return <LanguageContext.Provider value={{ locale, setLocale, t: (text) => translate(locale, text) }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

export function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();
  const [code, label] = locale === "en" ? ["VI", "Switch to Vietnamese"] : ["EN", "Chuyển sang tiếng Anh"];
  return (
    <button className="language-switcher" type="button" onClick={() => setLocale(locale === "en" ? "vi" : "en")} title={label}>
      {code}<span className="sr-only">, {label}</span>
    </button>
  );
}

export function SceneLoading() {
  const { t } = useLanguage();
  return <div className="scene-loading" role="status">{t("Preparing the interactive workspace…")}</div>;
}
