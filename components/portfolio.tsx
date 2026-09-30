"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { experiences, profile, skillGroups, speechMessages, heroHeadlines, technologies } from "@/content/portfolio";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false, loading: () => <div className="scene-loading" aria-hidden="true"><span>Preparing the interactive workspace…</span></div> });

const toolkitItems = [
  ...technologies.map((technology) => ({
    id: technology.id,
    name: technology.name,
    skillGroupId: technology.skillGroupId,
    highlighted: true,
  })),
  ...skillGroups.flatMap((group) => group.items
    .filter((item) => !technologies.some((technology) => technology.name === item))
    .map((item, index) => ({
      id: `${group.id}-${index}`,
      name: item,
      skillGroupId: group.id,
      highlighted: false,
    }))),
];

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

function RotatingHeadline({ pausedExternally, reducedMotion }: { pausedExternally: boolean; reducedMotion: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reducedMotion || pausedExternally || paused) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % heroHeadlines.length), 3000);
    return () => window.clearInterval(timer);
  }, [reducedMotion, pausedExternally, paused]);

  const activeIndex = reducedMotion ? 0 : index;
  return (
    <>
      <h1>
        <span className="hero-name">Ly Hoa Nam</span>
        <span className="sr-only">{` ${heroHeadlines.slice(0, -1).join(", ")}, and ${heroHeadlines[heroHeadlines.length - 1]}.`}</span>
        <span className="hero-headlines" aria-hidden="true">
          {heroHeadlines.map((headline, headlineIndex) => (
            <span key={headline} className={`hero-headline ${headlineIndex === activeIndex ? "is-active" : ""}`}>{headline}.</span>
          ))}
        </span>
      </h1>
      {!reducedMotion && <button className="headline-toggle" type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>{paused ? "Resume headline" : "Pause headline"}</button>}
    </>
  );
}

function SpeechBubble({ pausedExternally, reducedMotion }: { pausedExternally: boolean; reducedMotion: boolean }) {
  const [messageIndex, setMessageIndex] = useState(0);
  const [characterIndex, setCharacterIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const paused = pausedExternally || manualPaused;
  const message = speechMessages[messageIndex];

  useEffect(() => {
    if (paused) return;
    if (reducedMotion) {
      setCharacterIndex(message.length);
      const timer = window.setTimeout(() => setMessageIndex((current) => (current + 1) % speechMessages.length), 4800);
      return () => window.clearTimeout(timer);
    }
    if (characterIndex < message.length) {
      const timer = window.setTimeout(() => setCharacterIndex((current) => current + 1), 38);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      setCharacterIndex(0);
      setMessageIndex((current) => (current + 1) % speechMessages.length);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [paused, reducedMotion, characterIndex, message]);

  useEffect(() => setCharacterIndex(reducedMotion ? message.length : 0), [messageIndex, reducedMotion, message.length]);

  return (
    <div className="speech-wrap">
      <div className="speech-bubble" tabIndex={0} aria-describedby="speech-transcript">
        <span aria-hidden="true">{message.slice(0, characterIndex)}<span className="speech-cursor" /></span>
        <span className="sr-only">{message}</span>
      </div>
      <button className="speech-toggle" type="button" onClick={() => setManualPaused((value) => !value)} aria-pressed={manualPaused}>
        {manualPaused ? "Resume messages" : "Pause messages"}
      </button>
      <span className="sr-only" id="speech-transcript">Full message transcript: {speechMessages.join(" ")}</span>
    </div>
  );
}

type DrawerState = { open: boolean; groupId?: string; triggerId?: string };

function SkillsDrawer({ state, onClose }: { state: DrawerState; onClose: () => void }) {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!state.open) return;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("button");
    first?.focus();
    const focused = state.groupId ? document.getElementById(`skill-${state.groupId}`) : null;
    focused?.scrollIntoView({ block: "center" });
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

  if (!state.open) return null;
  return (
    <div className="drawer-shell" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="skills-drawer" role="dialog" aria-modal="true" aria-labelledby="skills-title" ref={panelRef}>
        <header className="drawer-header">
          <div><span className="eyebrow">Complete toolkit</span><h2 id="skills-title">Skills &amp; technologies</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close skills drawer">×</button>
        </header>
        <div className="drawer-scroll">
          <p className="drawer-intro">A practical toolkit shaped by production delivery, architecture work, mentoring, and performance optimization.</p>
          {skillGroups.map((group) => (
            <section key={group.id} id={`skill-${group.id}`} className={`skill-group ${state.groupId === group.id ? "is-highlighted" : ""}`} tabIndex={state.groupId === group.id ? -1 : undefined}>
              <h3>{group.category}</h3>
              <div className="skill-list">{group.items.map((item) => <span key={item}>{item}</span>)}</div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function Portfolio() {
  const [drawer, setDrawer] = useState<DrawerState>({ open: false });
  const [compact, setCompact] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [heroWidth, setHeroWidth] = useState(0);
  const [heroCovered, setHeroCovered] = useState(false);
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const experienceRef = useRef<HTMLElement>(null);
  const pushedDrawerState = useRef(false);

  const closeDrawer = useCallback(() => {
    const triggerId = drawer.triggerId;
    setDrawer({ open: false });
    if (pushedDrawerState.current && window.history.state?.skillsDrawer) window.history.back();
    else if (window.location.hash === "#skills") window.history.replaceState({}, "", `${window.location.pathname}${window.location.search}`);
    pushedDrawerState.current = false;
    window.setTimeout(() => document.getElementById(triggerId || "explore-skills")?.focus(), 0);
  }, [drawer.triggerId]);

  const openDrawer = useCallback((groupId?: string, triggerId = "explore-skills", pushHistory = true) => {
    setDrawer({ open: true, groupId, triggerId });
    if (pushHistory && window.location.hash !== "#skills") {
      window.history.pushState({ skillsDrawer: true, groupId }, "", "#skills");
      pushedDrawerState.current = true;
    }
  }, []);

  useEffect(() => {
    const visualResize = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 480));
    const updateStickyTop = () => {
      const hero = heroRef.current;
      if (hero) hero.style.setProperty("--hero-sticky-top", `${Math.min(0, window.innerHeight - hero.offsetHeight)}px`);
    };
    const heroResize = new ResizeObserver(([entry]) => {
      setHeroWidth(entry.contentRect.width);
      updateStickyTop();
    });
    let scrollFrame = 0;
    const updateCoverage = () => {
      scrollFrame = 0;
      setHeroCovered((experienceRef.current?.getBoundingClientRect().top ?? Infinity) <= 0);
    };
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateCoverage);
    };
    window.addEventListener("resize", updateStickyTop);
    window.addEventListener("scroll", onScroll, { passive: true });
    updateStickyTop();
    updateCoverage();
    if (visualRef.current) visualResize.observe(visualRef.current);
    if (heroRef.current) heroResize.observe(heroRef.current);
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), { threshold: 0.05 });
    if (visualRef.current) observer.observe(visualRef.current);
    const visibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    const history = () => {
      if (window.location.hash === "#skills") setDrawer({ open: true, groupId: window.history.state?.groupId, triggerId: "explore-skills" });
      else setDrawer({ open: false });
    };
    window.addEventListener("popstate", history);
    if (window.location.hash === "#skills") openDrawer(undefined, "nav-skills", false);
    return () => { window.cancelAnimationFrame(scrollFrame); window.removeEventListener("resize", updateStickyTop); window.removeEventListener("scroll", onScroll); visualResize.disconnect(); heroResize.disconnect(); observer.disconnect(); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("popstate", history); };
  }, [openDrawer]);

  const visibleToolkitCount = Math.min(
    toolkitItems.length,
    Math.max(7, 7 + Math.floor((heroWidth - 780) / 140)),
  );

  const sceneSelect = (id: string) => {
    const tech = technologies.find((item) => item.id === id);
    openDrawer(tech?.skillGroupId, tech ? `tech-${tech.id}` : "explore-skills");
  };

  return (
    <>
      <a className="skip-link" href="#main">Skip to portfolio content</a>
      <header className="site-header">
        <a className="brand-mark" href="#home" aria-label="Ly Hoa Nam, home"><span>NH</span></a>
        <nav aria-label="Primary navigation">
          <a href="#home">Home</a>
          <button id="nav-skills" type="button" onClick={() => openDrawer(undefined, "nav-skills")}>Skills</button>
          <a href="#experience">Experience</a>
          <a href="#contact">Contact</a>
        </nav>
        <a className="header-cv" href={profile.cvUrl} download="LyHoaNam-CV.pdf">CV ↓</a>
      </header>

      <main id="main" inert={drawer.open} aria-hidden={drawer.open || undefined}>
        <section className="hero" id="home" ref={heroRef} inert={heroCovered}>
          <div className="hero-copy">
            <span className="eyebrow"><span className="status-dot" /> Available for thoughtful collaborations</span>
            <p className="hero-kicker">Frontend systems · Product craft</p>
            <RotatingHeadline pausedExternally={!heroVisible || heroCovered || !pageVisible || drawer.open} reducedMotion={reducedMotion} />
            <p className="hero-summary">{profile.summary}</p>
            <div className="hero-actions">
              <button className="button button-primary" id="explore-skills" type="button" onClick={() => openDrawer(undefined, "explore-skills")}>Explore skills <span aria-hidden="true">↗</span></button>
              <a className="button button-secondary" href={profile.cvUrl} download="LyHoaNam-CV.pdf">Download CV <span aria-hidden="true">↓</span></a>
            </div>
            <dl className="hero-facts">
              <div><dt>Experience</dt><dd>6+ years</dd></div>
              <div><dt>Based in</dt><dd>{profile.shortLocation}</dd></div>
              <div><dt>Focus</dt><dd>Architecture &amp; performance</dd></div>
            </dl>
          </div>
          <div className="hero-visual" ref={visualRef}>
            <div className="hero-stage" aria-label="Interactive 3D portrait of Nam working at a laptop with orbiting technologies">
              <SpeechBubble pausedExternally={!heroVisible || heroCovered || !pageVisible || drawer.open} reducedMotion={reducedMotion} />
              <HeroScene compact={compact} paused={!heroVisible || heroCovered || !pageVisible || drawer.open} reducedMotion={reducedMotion} onSelect={sceneSelect} />
              <p className="drag-hint" aria-hidden="true"><span>↔</span> Drag gently to rotate</p>
            </div>
          </div>
          <div className="scene-accessibility-actions" role="group" aria-label="Main technologies">
            <span>My toolkit</span>
            <div className="hero-tech-list">
              {toolkitItems.slice(0, visibleToolkitCount).map((tech) => (
                <button
                  id={tech.highlighted ? `tech-${tech.id}` : `toolkit-${tech.id}`}
                  key={tech.id}
                  type="button"
                  onClick={() => tech.highlighted ? sceneSelect(tech.id) : openDrawer(tech.skillGroupId, `toolkit-${tech.id}`)}
                >
                  {tech.name}
                </button>
              ))}
              <button className="toolkit-more" id="view-all-toolkit" type="button" onClick={() => openDrawer(undefined, "view-all-toolkit")} aria-haspopup="dialog">… View all {skillGroups.reduce((count, group) => count + group.items.length, 0)} skills</button>
            </div>
          </div>
          <a className="scroll-cue" href="#experience"><span>Scroll to explore</span><b aria-hidden="true">↓</b></a>
        </section>

        <section className="experience" id="experience" ref={experienceRef}>
          <div className="section-heading"><span className="section-number">01</span><div><span className="eyebrow">Work experience</span><h2>Work &amp; impact</h2><p className="experience-intro">6+ years building production web applications, growing from individual contributor to team lead. Delivering features, strengthening frontend foundations, and helping engineers grow.</p></div></div>
          <div className="experience-list">
            {experiences.map((item, index) => (
              <article className="experience-card" key={item.id}>
                <div className="experience-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="experience-main"><h3>{item.project}</h3><p className="role">{item.role}</p><ul>{item.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul></div>
                <time>{item.period}</time>
              </article>
            ))}
          </div>
        </section>

        <section className="contact" id="contact">
          <div className="contact-orbit" aria-hidden="true"><span>LET’S BUILD SOMETHING USEFUL · </span></div>
          <span className="eyebrow">Contact</span>
          <h2>Let’s work<br />together<span>.</span></h2>
          <p>Have a frontend challenge, a product to scale, or a team that values thoughtful engineering? Let’s talk.</p>
          <a className="contact-email" href={`mailto:${profile.email}`}>{profile.email}<span aria-hidden="true">↗</span></a>
          <div className="contact-details">
            <a href={`tel:${profile.phone}`}><small>Phone</small>{profile.phone}</a>
            <a href={`mailto:${profile.email}`}><small>Email</small>{profile.email}</a>
            <div><small>Location</small>{profile.location}</div>
            <a href={profile.linkedin} target="_blank" rel="noreferrer"><small>LinkedIn</small>/nam-ly ↗</a>
          </div>
          <footer><span>© 2026 Ly Hoa Nam</span><span>Designed for clarity, built with care.</span><a href="#home">Back to top ↑</a></footer>
        </section>
      </main>

      <a className="floating-cv" href={profile.cvUrl} download="LyHoaNam-CV.pdf" aria-label="Download Ly Hoa Nam CV"><span>CV</span><b>↓</b></a>
      <SkillsDrawer state={drawer} onClose={closeDrawer} />
    </>
  );
}
