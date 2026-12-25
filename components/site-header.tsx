"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/portfolio";
import { Icon } from "./icons";
import { LanguageSwitcher, useLanguage } from "./language-provider";
import { observePassed } from "./observe-passed";

const links = [["home", "Home"], ["ai", "AI"], ["work", "Work"], ["skills", "Skills"], ["contact", "Contact"]];

// The section under a line at 31% of the screen height. The last section can be too short to get there,
// so it also counts as current once all of it is visible.
function useCurrentSection() {
  const [current, setCurrent] = useState("");
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section[id]"));
    let passed = "home";
    let atEnd = false;
    const last = sections[sections.length - 1];
    const update = () => setCurrent(atEnd ? last.id : passed);
    const stop = observePassed(sections, 31, (index) => { passed = sections[index]?.id ?? "home"; update(); });
    const end = new IntersectionObserver((entries) => { atEnd = entries[entries.length - 1].intersectionRatio >= 0.98; update(); }, { threshold: 0.98 });
    end.observe(last);
    return () => { stop(); end.disconnect(); };
  }, []);
  return current;
}

export function SiteHeader({ inert }: { inert: boolean }) {
  const { t } = useLanguage();
  const current = useCurrentSection();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    const onLeave = (event: Event) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
    };
  }, [menuOpen]);

  return (
    <header className="site-header" ref={headerRef} inert={inert}>
      <a className="brand-mark" href="#home" onClick={closeMenu}><img src="/icons/brand.webp" alt={t("Ly Hoa Nam, home")} width={144} height={144} /></a>
      <nav id="site-nav" className={menuOpen ? "is-open" : undefined} aria-label={t("Primary navigation")}>
        {links.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id ? "true" : undefined} onClick={closeMenu}>{t(label)}</a>)}
      </nav>
      <div className="header-actions">
        <LanguageSwitcher />
        <a className="header-cv" href={profile.cvUrl} download="LyHoaNam-CV.pdf" aria-label={t("Download CV")}>CV <Icon name="down" /></a>
        <button className="menu-toggle" id="menu-toggle" type="button" ref={toggleRef} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? t("Close menu") : t("Open menu")} onClick={() => setMenuOpen((value) => !value)}>
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>
      </div>
    </header>
  );
}
