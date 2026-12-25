"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent } from "react";
import { heroSkills, profile } from "@/content/portfolio";
import { CharacterStage } from "./character-stage";
import { FloatingCharacter } from "./floating-character";
import { FLOAT_MARGIN, nextPhase, type FloatPhase } from "./float-phase";
import type { StageControls } from "./hero-scene";
import { sectionIds, sectionLines } from "@/content/speech";
import { Icon } from "./icons";
import { useLanguage } from "./language-provider";
import { observePassed } from "./observe-passed";
import { AiSection, ContactSection, PeopleSection, SkillsSection, WorkSection } from "./sections";
import { SiteHeader } from "./site-header";
import { SkillsDrawer, type DrawerState } from "./skills-drawer";

const defaultTrigger = "hero-skills";
// "#skills" is the section on the page, so the open drawer has its own address.
const drawerHash = "#all-skills";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

// A drawer opened from its own link has no trigger, so focus goes to the hero button.
function focusTrigger(triggerId = defaultTrigger) {
  document.getElementById(triggerId)?.focus({ preventScroll: true });
}

export default function Portfolio({ buildMonth }: { buildMonth: string }) {
  const { t } = useLanguage();
  const [drawer, setDrawer] = useState<DrawerState>({ open: false });
  const [heroVisible, setHeroVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [heroCovered, setHeroCovered] = useState(false);
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  const [manualPaused, setManualPaused] = useState(false);
  const togglePause = useCallback(() => setManualPaused((value) => !value), []);
  const [phase, setPhase] = useState<FloatPhase>("seated");
  const [sectionLine, setSectionLine] = useState(0);
  const stageControls = useRef<StageControls | null>(null);
  const evaluate = useRef<() => void>(() => {});
  // Set between history.back() and its popstate. Closing twice then must not go back twice, and opening has to wait.
  const leaving = useRef<{ triggerId?: string; reopen?: () => void }>(undefined);

  const closeDrawer = useCallback(() => {
    if (leaving.current) return;
    if (window.history.state?.skillsDrawer) {
      leaving.current = { triggerId: window.history.state.triggerId };
      window.history.back();
    } else if (window.location.hash === drawerHash) window.history.replaceState({}, "", `${window.location.pathname}${window.location.search}`);
    setDrawer((current) => ({ ...current, open: false }));
  }, []);

  const openDrawer = useCallback(function open(groupId?: string, triggerId = defaultTrigger) {
    if (leaving.current) { leaving.current.reopen = () => open(groupId, triggerId); return; }
    setDrawer({ open: true, groupId, triggerId });
    if (window.location.hash !== drawerHash) window.history.pushState({ skillsDrawer: true, groupId, triggerId }, "", drawerHash);
  }, []);

  // Runs for every way of closing, including the browser Back button.
  useEffect(() => {
    const closed = wasOpen.current && !drawer.open;
    wasOpen.current = drawer.open;
    if (!closed) return;
    focusTrigger(drawer.triggerId);
    // Going back to a URL with a hash clears focus right after popstate, so set it again when that is done.
    const timer = window.setTimeout(() => focusTrigger(drawer.triggerId), 0);
    return () => window.clearTimeout(timer);
  }, [drawer.open, drawer.triggerId]);

  useEffect(() => {
    const syncWithHash = () => {
      const left = leaving.current;
      leaving.current = undefined;
      if (window.location.hash === drawerHash) setDrawer({ open: true, groupId: window.history.state?.groupId, triggerId: window.history.state?.triggerId });
      else setDrawer((current) => ({ ...current, open: false }));
      if (left) window.setTimeout(left.reopen ?? (() => focusTrigger(left.triggerId)), 0);
    };
    window.addEventListener("popstate", syncWithHash);
    if (window.location.hash === drawerHash) syncWithHash();
    return () => window.removeEventListener("popstate", syncWithHash);
  }, []);

  useEffect(() => {
    // Only a hero that fits the viewport stays put while the next section slides over it. In a taller one,
    // the browser's scroll-to-focus overshoots a sticky box and leaves the focused control covered.
    const updatePinning = () => {
      const hero = heroRef.current;
      if (hero) hero.style.position = hero.offsetHeight > window.innerHeight ? "relative" : "";
    };
    const visibility = () => setPageVisible(!document.hidden);
    const heroResize = new ResizeObserver(updatePinning);
    const observer = new IntersectionObserver((entries) => setHeroVisible(entries[entries.length - 1].isIntersecting), { threshold: 0.05 });
    const stopCoverage = coverRef.current ? observePassed([coverRef.current], 0, (index) => setHeroCovered(index === 0)) : undefined;
    if (heroRef.current) heroResize.observe(heroRef.current);
    if (visualRef.current) observer.observe(visualRef.current);
    window.addEventListener("resize", updatePinning);
    document.addEventListener("visibilitychange", visibility);
    updatePinning();
    return () => {
      stopCoverage?.();
      heroResize.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", updatePinning);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // The floating character: decide on every scroll whether the seated one is being lost from view.
  const drawerOpen = drawer.open;
  useEffect(() => {
    const header = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-space")) * parseFloat(getComputedStyle(document.documentElement).fontSize) || 92;
    // A jump past the hero (a section link, or opening the page at a section) skips the stand-up.
    let jumpedUntil = window.location.hash && window.location.hash !== drawerHash && window.location.hash !== "#home" ? Infinity : 0;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href^='#']");
      const hash = link?.getAttribute("href");
      if (hash && hash !== "#home" && hash !== "#main" && hash !== drawerHash) jumpedUntil = performance.now() + 1500;
    };
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = stageControls.current?.characterRect();
      const hero = heroRef.current, cover = coverRef.current;
      setPhase((current) => {
        const away = current === "leaving" || current === "floating";
        const margin = away ? FLOAT_MARGIN : 0;
        let lost = false;
        if (rect && hero && cover) {
          // Pinned hero: the next section rises over the character's knees. Unpinned: its head passes under the header.
          lost = getComputedStyle(hero).position === "sticky"
            ? cover.getBoundingClientRect().top < rect.top + rect.height * .72 + margin
            // Early enough for it to get up below the header: standing, it is a fifth taller.
            : rect.top < header() + rect.height * .2 + margin;
        }
        const jumped = performance.now() < jumpedUntil;
        // The browser scrolls to the section before the scene has loaded, so without a character there is no answer yet.
        if (rect && !lost && jumpedUntil === Infinity) jumpedUntil = 0;
        const next = nextPhase(current, { lost, atTop: window.scrollY < 4, reducedMotion, jumped, drawerOpen });
        // It first puts the new laptop down; the end of that asks again.
        if (current === "seated" && next === "leaving" && stageControls.current?.fetching()) { stageControls.current.hurry(); return current; }
        return next;
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    evaluate.current = schedule;
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("click", onClick, true);
    // The hero scene reports its character a moment after it loads.
    const retry = window.setInterval(() => { if (stageControls.current?.characterRect()) { window.clearInterval(retry); schedule(); } }, 250);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("click", onClick, true);
      window.clearInterval(retry);
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion, drawerOpen]);
  const settle = useCallback((to: FloatPhase) => {
    setPhase((current) => (current === "leaving" && to === "floating") || (current === "returning" && to === "seated") ? to : current);
    evaluate.current();
  }, []);
  const characterRect = useCallback(() => stageControls.current?.characterRect() ?? null, []);
  const characterView = useCallback(() => stageControls.current?.characterView() ?? null, []);
  const fetchLaptop = useCallback(() => stageControls.current?.fetchLaptop(() => evaluate.current()), []);
  const goHome = useCallback(() => window.scrollTo({ top: 0 }), []);
  useEffect(() => {
    const sections = sectionIds.flatMap((id) => document.getElementById(id) ?? []);
    return observePassed(sections, 40, (index) => setSectionLine(Math.max(0, index)));
  }, []);

  // The browser counts a covered sticky control as visible, so bring the hero back when focus lands in it.
  const revealFocus = (event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.offsetHeight > window.innerHeight) return;
    const coverTop = coverRef.current?.getBoundingClientRect().top ?? Infinity;
    if (event.target.id !== "hero-stage" && event.target.getBoundingClientRect().bottom > coverTop) window.scrollTo({ top: 0 });
  };

  return (
    <>
      <a className="skip-link" href="#main">{t("Skip to portfolio content")}</a>
      <SiteHeader inert={drawer.open} />

      <main id="main" tabIndex={-1} inert={drawer.open}>
        {/* The hero is sticky, so it is never "scrolled away" for an anchor; this marker stays at the real top. */}
        <span className="page-top" id="home" />
        <section className="hero" ref={heroRef} onFocus={revealFocus} aria-labelledby="hero-name">
          <div className="hero-copy">
            <p className="hero-role">{t(profile.role)}</p>
            <h1 id="hero-name">{profile.name}</h1>
            <p className="hero-promise">{t(profile.promise)}</p>
            <p className="hero-summary">{t(profile.summary)}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#work">{t("See my work")} <Icon name="down" /></a>
              <a className="button button-secondary" href={profile.cvUrl} download="LyHoaNam-CV.pdf">{t("Download CV")}</a>
            </div>
            <div className="hero-facts">
              <dl>
                <div><dt>{t("Experience")}</dt><dd>{t("7+ years in IT")}</dd></div>
                <div><dt>{t("Based in")}</dt><dd>{t(profile.shortLocation)}</dd></div>
                <div><dt>{t("Works with")}</dt><dd>{t("A Japanese team")}</dd></div>
                {heroSkills.map((row) => <div className="hero-stack" key={row.title}><dt>{t(row.title)}</dt><dd>{row.items.map((item) => t(item).replaceAll(" ", "\u00a0")).join(", ")}</dd></div>)}
              </dl>
              <button className="button button-quiet" id={defaultTrigger} type="button" aria-haspopup="dialog" onClick={() => openDrawer()}>{t("View all skills")} <Icon name="panel" /></button>
            </div>
          </div>
          <div className="hero-visual" ref={visualRef}>
            <CharacterStage paused={!heroVisible || heroCovered || !pageVisible || drawer.open || phase === "floating"} reducedMotion={reducedMotion} onOpenSkills={openDrawer}
              characterHidden={phase !== "seated"} controlsRef={stageControls} manualPaused={manualPaused} onPauseToggle={togglePause} />
          </div>
        </section>

        <AiSection ref={coverRef} />
        <WorkSection buildMonth={buildMonth} />
        <SkillsSection onOpenSkills={openDrawer} />
        <PeopleSection />
        <ContactSection />
      </main>

      <FloatingCharacter phase={phase} startRect={characterRect} heroView={characterView} paused={!pageVisible} still={reducedMotion || manualPaused} reducedMotion={reducedMotion}
        hidden={drawer.open} manualPaused={manualPaused} line={sectionLine} lines={sectionLines} onSettled={settle} onEmptyHanded={fetchLaptop} onPauseToggle={togglePause} onHome={goHome} />
      <SkillsDrawer state={drawer} onClose={closeDrawer} />
    </>
  );
}
