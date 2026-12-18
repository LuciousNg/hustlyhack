"use client";

import { Tab, TabList } from "@astryxdesign/core/TabList";
import { GlassPane } from "./glass-pane";
import { useState } from "react";

type PreviewJudge = "investor" | "skeptic" | "technical";

const PREVIEW_PANELS: Record<
  PreviewJudge,
  {
    tabLabel: string;
    colorClass: string;
    question: string;
    criterion: string;
    noteTitle: string;
    noteBody: string;
  }
> = {
  investor: {
    tabLabel: "Investor",
    colorClass: "text-[var(--arena-judge-investor-fg)]",
    question: "What evidence suggests the pilot can prevent half of those conflicts?",
    criterion: "problem-and-evidence",
    noteTitle: "Evidence gap.",
    noteBody:
      "The brief reports 8 conflicts in 40 requests. The proposal still needs support for its 50% target.",
  },
  skeptic: {
    tabLabel: "Skeptic",
    colorClass: "text-[var(--arena-judge-skeptic-fg)]",
    question: "How will you tell if fewer bookings explain the drop in conflicts?",
    criterion: "measurement-and-decision",
    noteTitle: "Measurement risk.",
    noteBody:
      "A lower conflict count could reflect lower demand. The comparison needs a request count for each period.",
  },
  technical: {
    tabLabel: "Technical Judge",
    colorClass: "text-[var(--arena-judge-tech-fg)]",
    question: "How will you prevent double-booking if two organizers submit at the same second?",
    criterion: "feasibility",
    noteTitle: "Concurrency check.",
    noteBody:
      "The claim leaves open what happens when two requests compete for the same slot.",
  },
};

const JUDGE_ORDER: readonly PreviewJudge[] = ["investor", "skeptic", "technical"];

export function RehearsalPreview({ rubric }: {
  rubric: readonly { id: string; title: string; weight: number }[];
}) {
  const [selected, setSelected] = useState<PreviewJudge>("investor");

  return (
    <aside aria-labelledby="preview-title" className="arena-optics">
      <GlassPane className="arena-choreo-card">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="preview-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-[var(--arena-accent-primary)]">
              <path d="M2 10v4m5-8v12m5-16v20m5-15v10m5-7v4" />
            </svg>
            AI War Room
          </h2>
          <p className="text-sm text-[var(--arena-text-secondary)]">Sample preview</p>
        </header>
        <h3 className="mt-7 text-sm font-medium text-[var(--arena-text-secondary)]">Submission excerpt</h3>
        <blockquote className="mt-2 text-lg leading-relaxed text-pretty sm:text-xl">
          “Our booking pilot will <mark>cut room conflicts by 50%</mark>.”
        </blockquote>

        <div className="arena-lens mt-6" data-judge={selected}>
          <span
            aria-hidden="true"
            className="arena-lens-thumb"
            data-refract="1"
            data-refract-bezel="9"
            data-refract-bezel-depth="0.065"
            data-refract-aberration="0.18"
            data-refract-blur="2"
          />
          <TabList
            aria-label="Judge panel preview"
            role="tablist"
            layout="fill"
            edge="bleed"
            overflow="visible"
            value={selected}
            onChange={value => {
              const id = JUDGE_ORDER.find(item => item === value);
              if (id) setSelected(id);
            }}
          >
            {JUDGE_ORDER.map(id => (
              <Tab key={id} value={id} label={PREVIEW_PANELS[id].tabLabel} panelId={`preview-${id}`} />
            ))}
          </TabList>
        </div>

        <div className="grid">
          {JUDGE_ORDER.map(id => {
            const judge = PREVIEW_PANELS[id];
            const criterion = rubric.find(item => item.id === judge.criterion);
            return (
              <section
                key={id}
                id={`preview-${id}`}
                role="tabpanel"
                aria-label={judge.tabLabel}
                aria-hidden={selected !== id}
                tabIndex={selected === id ? 0 : -1}
                className="arena-example"
              >
                <p className="py-6 text-xl leading-snug font-medium tracking-tight text-pretty sm:text-2xl">{judge.question}</p>
                <footer className="border-t border-[var(--arena-glass-edge)] pt-5 text-sm">
                  {criterion && (
                    <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold">
                      {criterion.title}
                      <span className="font-normal text-[var(--arena-text-secondary)] tabular-nums">{criterion.weight}% weight</span>
                    </h3>
                  )}
                  <p className="mt-2 leading-relaxed text-[var(--arena-text-secondary)]">
                    <strong className={judge.colorClass}>{judge.noteTitle}</strong>{" "}{judge.noteBody}
                  </p>
                </footer>
              </section>
            );
          })}
        </div>
      </GlassPane>
    </aside>
  );
}
