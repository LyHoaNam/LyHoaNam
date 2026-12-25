"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { datedWork, education, type DatedWork } from "@/content/portfolio";
import { useLanguage } from "./language-provider";
import { observePassed } from "./observe-passed";
import { useReveal } from "./use-reveal";

// "2024-10" as a running number of months.
const monthNumber = (month: string) => {
  const [year, value] = month.split("-").map(Number);
  return year * 12 + value - 1;
};
type ChartedWork = DatedWork & { chart: NonNullable<DatedWork["chart"]> };
const oldestFirst = datedWork.filter((item): item is ChartedWork => Boolean(item.chart)).sort((a, b) => monthNumber(a.chart.start) - monthNumber(b.chart.start));
const chartStart = monthNumber(oldestFirst[0].chart.start);

const lastMonth = ({ chart }: ChartedWork, now: number) => chart.end ? monthNumber(chart.end) : now;

// Each bar goes into the first lane that is free when it starts. A short bar also needs free space before it,
// because its label stands there when it does not fit inside.
const labelMonths = 14;
function assignLanes(now: number) {
  const lanes: ChartedWork[][] = [];
  for (const item of oldestFirst) {
    const start = monthNumber(item.chart.start);
    const from = lastMonth(item, now) - start < labelMonths ? start - labelMonths : start;
    const lane = lanes.find((bars) => lastMonth(bars[bars.length - 1], now) < from);
    if (lane) lane.push(item);
    else lanes.push([item]);
  }
  return lanes;
}

// The page is built once, so the build month goes stale; the visitor's month replaces it after mount.
function useCurrentMonth(buildMonth: string) {
  const [month, setMonth] = useState(() => monthNumber(buildMonth));
  useEffect(() => {
    const today = new Date();
    setMonth((built) => Math.max(built, today.getFullYear() * 12 + today.getMonth()));
  }, []);
  return month;
}

function Chart({ buildMonth }: { buildMonth: string }) {
  const { t } = useLanguage();
  const ref = useReveal<HTMLDivElement>();
  const now = useCurrentMonth(buildMonth);
  // A bar runs from the start of its first month to the end of its last one.
  const length = now + 1 - chartStart;
  const position = (month: number) => `${(((month - chartStart) / length) * 100).toFixed(2)}%`;
  const firstYear = Math.ceil(chartStart / 12);
  const years = Array.from({ length: Math.floor(now / 12) - firstYear + 1 }, (_, index) => firstYear + index);

  // Stays with the build month: moving a bar to another lane later would rebuild it.
  const lanes = assignLanes(monthNumber(buildMonth));

  const bar = (item: ChartedWork) => {
    const { id, chart } = item;
    const start = monthNumber(chart.start);
    const end = lastMonth(item, now);
    const label = t(chart.label);
    // Rough text width against the bar's length in the narrowest chart, about 280 px.
    const fits = ((end + 1 - start) / length) * 280 > label.length * 7.5 + 12;
    const kind = `${chart.end ? "" : "is-ongoing"} ${chart.roughStart ? "is-rough" : ""} ${chart.roughEnd ? "is-rough-end" : ""} ${end - start < labelMonths ? "is-short" : ""} ${fits ? "" : "is-labelled"}`;
    const wait = oldestFirst.indexOf(item) * 150;
    return (
      <div className={`tl-item ${kind}`} key={id} style={{ "--from": position(start), "--to": position(end + 1), "--wait": `${wait}ms` } as CSSProperties}>
        <div className="tl-bar" data-for={`work-${id}`}>{label}<i>{label}</i></div>
        {!fits && <span className="tl-label">{label}</span>}
      </div>
    );
  };

  return (
    <div className="tl-chart" ref={ref} aria-hidden="true" style={{ "--lanes": lanes.length } as CSSProperties}>
      <div className="tl-axis">
        {years.map((year, index) => {
          const toNow = now + 1 - year * 12;
          // Labels give way to "Now"; small screens only have room for every second year.
          const label = toNow < 12 ? "is-crowded" : index % 2 || toNow < 24 ? "is-minor" : "";
          return <div className={`tl-tick ${label}`} key={year} style={{ "--at": position(year * 12) } as CSSProperties}><span>{year}</span></div>;
        })}
        <div className="tl-now"><span>{t("Now")}</span></div>
      </div>
      <div className="tl-lanes">{lanes.map((bars) => <div className="tl-lane" key={bars[0].id}>{bars.map(bar)}</div>)}</div>
      <div className="tl-chart-origin"><span>{education.period}</span><div className="tl-bar" data-for="work-education">{t("Education")}<i>{t("Education")}</i></div></div>
    </div>
  );
}

function EntryDate({ children }: { children: string }) {
  return <p className="tl-date mark" data-on="false" data-text={children}>{children}</p>;
}

export function WorkTimeline({ buildMonth }: { buildMonth: string }) {
  const { t } = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);

  // One entry is active: the last one whose top passed 40% of the screen height.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const entries = Array.from(root.querySelectorAll<HTMLElement>(".tl-entry"));
    return observePassed(entries, 40, (active) => {
      entries.forEach((entry, index) => {
        const isActive = String(index === active);
        entry.dataset.passed = String(index <= active);
        entry.querySelector<HTMLElement>(".tl-date")!.dataset.on = isActive;
        // Work without known months has no bar.
        const bar = root.querySelector<HTMLElement>(`[data-for="${entry.id}"]`);
        if (bar) bar.dataset.active = isActive;
      });
      // Only read where the browser has no scroll-driven animations.
      root.style.setProperty("--progress", String(Math.min(1, (active + 1) / datedWork.length)));
    });
  }, []);

  return (
    <div className="timeline" ref={rootRef}>
      <Chart buildMonth={buildMonth} />
      <div className="tl-main">
        <div className="tl-dated">
          <span className="tl-spine" aria-hidden="true" />
          <ol>
            {datedWork.map((item) => (
              <li className={`tl-entry ${item.lead ? "" : "is-compact"}`} id={`work-${item.id}`} key={item.id}>
                <span className="tl-node" aria-hidden="true" />
                <EntryDate>{t(item.period)}</EntryDate>
                <h3>{t(item.project)}</h3>
                {item.role && <p className="work-role">{t(item.role)}</p>}
                {item.lead && <p className="work-lead">{t(item.lead)}</p>}
                {item.highlights && <ul className="work-highlights">{item.highlights.map((highlight) => <li key={highlight}>{t(highlight)}</li>)}</ul>}
                {item.summary && <p className="work-text">{t(item.summary)}</p>}
              </li>
            ))}
          </ol>
        </div>
        <div className="tl-entry tl-origin is-compact" id="work-education">
          <span className="tl-node" aria-hidden="true" />
          <EntryDate>{education.period}</EntryDate>
          <h3>{t(education.major)}</h3>
          <p className="work-role">{t(education.school)}</p>
        </div>
      </div>
    </div>
  );
}
