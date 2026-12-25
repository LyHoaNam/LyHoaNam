"use client";

import { useEffect, useRef, useState } from "react";
import { skillGroups } from "@/content/portfolio";
import { Icon } from "./icons";
import { useLanguage } from "./language-provider";

export type DrawerState = { open: boolean; groupId?: string; triggerId?: string };

export function SkillsDrawer({ state, onClose }: { state: DrawerState; onClose: () => void }) {
  const { t } = useLanguage();
  const [present, setPresent] = useState(state.open);
  if (state.open && !present) setPresent(true);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!state.open) return;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>("button")?.focus();
    if (state.groupId) document.getElementById(`skill-${state.groupId}`)?.scrollIntoView({ block: "center" });
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])'));
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
      if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
    };
    document.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", handleKey); document.body.style.overflow = previousOverflow; };
  }, [state.open, state.groupId, onClose]);

  // Stays for its exit animation (180 ms in motion.css). It is inert by then, and focus is already back on the page.
  useEffect(() => {
    if (state.open) return;
    const timer = window.setTimeout(() => setPresent(false), 180);
    return () => window.clearTimeout(timer);
  }, [state.open]);

  if (!present) return null;
  return (
    <div className={`drawer-shell ${state.open ? "" : "is-closing"}`} role="presentation" inert={!state.open} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="skills-drawer" role="dialog" aria-modal="true" aria-labelledby="skills-title" ref={panelRef}>
        <header className="drawer-header">
          <h2 id="skills-title">{t("Skills & technologies")}</h2>
          <button className="icon-button" type="button" onClick={onClose} aria-label={t("Close skills drawer")}><Icon name="close" /></button>
        </header>
        {/* Focusable so that arrow keys and Page Down can scroll the list. */}
        <div className="drawer-scroll" tabIndex={0} role="region" aria-label={t("Skill list")}>
          {skillGroups.map((group) => (
            <section key={group.id} id={`skill-${group.id}`} className={`skill-group ${state.groupId === group.id ? "is-highlighted" : ""}`}>
              <h3>{t(group.category)}</h3>
              <ul className="skill-list">{group.items.map((item) => <li key={item}>{t(item)}</li>)}</ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
