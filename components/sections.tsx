"use client";

import { memo, type CSSProperties, type Ref } from "react";
import { agentTeam, aiStatement, aiWork, peopleSkills, profile, skillAreas, undatedWork } from "@/content/portfolio";
import { AiLoop, Gate } from "./ai-loop";
import { CopyEmail } from "./copy-email";
import { Icon } from "./icons";
import { useLanguage } from "./language-provider";
import { useReveal } from "./use-reveal";
import { WorkTimeline } from "./work-timeline";

const order = (index: number) => ({ "--i": index }) as CSSProperties;

// Memoized: the page renders again whenever the character changes place, and the sections do not depend on that.
export const AiSection = memo(function AiSection({ ref }: { ref: Ref<HTMLElement> }) {
  const { t } = useLanguage();
  const headingRef = useReveal<HTMLDivElement>();
  return (
    <section className="section ai" id="ai" ref={ref} aria-labelledby="ai-title">
      <div className="section-inner">
        <div className="section-heading" ref={headingRef}>
          <h2 id="ai-title">{t("Building with AI")}</h2>
          <p className="ai-lead">{t(aiStatement.before)} <span className="mark" data-text={t(aiStatement.key)}>{t(aiStatement.key)}</span>{t(aiStatement.after)}</p>
        </div>
        <div className="ai-list">
          {aiWork.map((item) => <article key={item.id}><h3>{t(item.title)}</h3><p>{t(item.body)}</p></article>)}
        </div>
        {/* The entry itself says how far down it stops, so that it is the active one in the timeline. */}
        <p className="ai-more"><a href="#work-ai-cms">{t("Also built with AI: a product CMS, around March to May 2026")}<Icon name="down" /></a></p>
        <article className="case">
          <div className="case-copy">
            <h3>{t(agentTeam.title)}</h3>
            <p>{t(agentTeam.intro)}</p>
          </div>
          <AiLoop />
          <div className="gates">
            <h4>{t("Four gates")}</h4>
            <ol>{agentTeam.gates.map((gate, index) => <li key={gate.title}><Gate number={index + 1} /><strong>{t(gate.title)}</strong><p>{t(gate.body)}</p></li>)}</ol>
          </div>
          <div className="catches">
            <h4>{t("What the gates caught")}</h4>
            <ul>
              {agentTeam.catches.map((item) => (
                <li key={item.title}>
                  <p><strong>{t(item.title)}</strong>{t(item.found)}</p>
                  <Icon name="right" />
                  <p>{t(item.changed)}</p>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
});

export const WorkSection = memo(function WorkSection({ buildMonth }: { buildMonth: string }) {
  const { t } = useLanguage();
  return (
    <section className="section work" id="work" aria-labelledby="work-title">
      <div className="section-inner">
        <div className="section-heading"><h2 id="work-title">{t("Selected work")}</h2></div>
        <WorkTimeline buildMonth={buildMonth} />
        <div className="undated">
          <h3>{t("Other projects")}</h3>
          <div className="undated-list">
            {undatedWork.map((item) => <article key={item.id}><h4>{t(item.project)}</h4><p>{t(item.summary)}</p></article>)}
          </div>
        </div>
      </div>
    </section>
  );
});

export const SkillsSection = memo(function SkillsSection({ onOpenSkills }: { onOpenSkills: (groupId?: string, triggerId?: string) => void }) {
  const { t } = useLanguage();
  return (
    <section className="section skills" id="skills" aria-labelledby="skills-heading">
      <div className="section-inner">
        <div className="section-heading"><h2 id="skills-heading">{t("Skills")}</h2><p>{t("Choose an area to open its full list.")}</p></div>
        <ul className="skill-areas">
          {skillAreas.map((area) => (
            <li key={area.opens}>
              <h3><button id={`skills-area-${area.opens}`} type="button" aria-haspopup="dialog" onClick={() => onOpenSkills(area.opens, `skills-area-${area.opens}`)}>{t(area.title)}</button></h3>
              <p>{area.items.map(t).join(", ")}</p>
              <span className="skill-area-icon"><Icon name="right" /></span>
            </li>
          ))}
        </ul>
        <button className="button button-primary" id="view-all-skills" type="button" aria-haspopup="dialog" onClick={() => onOpenSkills(undefined, "view-all-skills")}>{t("View all skills")} <Icon name="panel" /></button>
      </div>
    </section>
  );
});

export const PeopleSection = memo(function PeopleSection() {
  const { t } = useLanguage();
  const listRef = useReveal<HTMLDivElement>();
  return (
    <section className="section people" id="people" aria-labelledby="people-title">
      <div className="section-inner">
        <div className="section-heading"><h2 id="people-title">{t("Working with people")}</h2></div>
        <div className="people-list" ref={listRef}>
          {peopleSkills.map((item, index) => <article key={item.id} style={order(index)}><h3>{t(item.title)}</h3><p>{t(item.body)}</p></article>)}
        </div>
      </div>
    </section>
  );
});

export const ContactSection = memo(function ContactSection() {
  const { t } = useLanguage();
  const mailRef = useReveal<HTMLDivElement>();
  return (
    <section className="section contact" id="contact" aria-labelledby="contact-title">
      <div className="section-inner">
        <h2 id="contact-title">{t("Let’s work together")}<span>.</span></h2>
        <p className="contact-intro">{t("Looking for someone in full-stack, AI or a team-lead role? Tell me what you are building.")}</p>
        <div className="contact-row">
          <div className="contact-mail" ref={mailRef}>
            <a className="contact-email" href={`mailto:${profile.email}`}>{profile.email}<Icon name="external" /></a>
            <CopyEmail email={profile.email} />
          </div>
          <dl className="contact-details">
            <div><dt>{t("Phone")}</dt><dd><a href={`tel:${profile.phone}`}>{profile.phoneDisplay}</a></dd></div>
            <div><dt>LinkedIn</dt><dd><a href={profile.linkedin} target="_blank" rel="noreferrer">/nam-ly <Icon name="external" /></a></dd></div>
            <div><dt>{t("Location")}</dt><dd>{t(profile.location)}</dd></div>
          </dl>
        </div>
        <footer><span>© 2026 {profile.name}</span><a href="#home">{t("Back to top")} <Icon name="up" /></a></footer>
      </div>
    </section>
  );
});
