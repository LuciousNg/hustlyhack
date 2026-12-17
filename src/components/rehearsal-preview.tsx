"use client";

import { useState } from "react";

type PreviewJudge = "investor" | "skeptic" | "technical";

const PREVIEW_PANELS: Record<
  PreviewJudge,
  {
    tabLabel: string;
    activeLabel: string;
    colorClass: string;
    question: string;
    criterion: string;
    weight: string;
    noteTitle: string;
    noteBody: string;
  }
> = {
  investor: {
    tabLabel: "Investor",
    activeLabel: "Investor asks",
    colorClass: "text-[var(--arena-judge-investor-fg)]",
    question: "What evidence suggests the pilot can prevent half of those conflicts?",
    criterion: "Problem and evidence",
    weight: "25% weight",
    noteTitle: "Evidence gap.",
    noteBody:
      "The brief reports 8 conflicts in 40 requests. The proposal still needs support for its 50% target.",
  },
  skeptic: {
    tabLabel: "Skeptic",
    activeLabel: "Skeptic asks",
    colorClass: "text-[var(--arena-judge-skeptic-fg)]",
    question: "What happens if two clubs ignore the booking rule during exam week?",
    criterion: "Risk and edge cases",
    weight: "25% weight",
    noteTitle: "Enforcement risk.",
    noteBody:
      "Self-reported scheduling relies on student compliance unless an organizer override or lock exists.",
  },
  technical: {
    tabLabel: "Technical Judge",
    activeLabel: "Technical Judge asks",
    colorClass: "text-[var(--arena-judge-tech-fg)]",
    question: "How will you prevent double-booking if two organizers submit at the same second?",
    criterion: "Execution feasibility",
    weight: "25% weight",
    noteTitle: "Concurrency check.",
    noteBody:
      "A single-slot lock or server-side transaction needs to be specified before pilot launch.",
  },
};

const JUDGE_ORDER: readonly PreviewJudge[] = ["investor", "skeptic", "technical"];

export function RehearsalPreview() {
  const [selected, setSelected] = useState<PreviewJudge>("investor");
  const current = PREVIEW_PANELS[selected];

  return (
    <aside aria-labelledby="preview-title" className="arena-choreo-card relative isolate min-w-0">
      <svg
        aria-hidden="true"
        viewBox="0 0 780 620"
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 hidden w-[135%] max-w-none -translate-1/2 text-[var(--arena-border-subtle)] lg:block"
      >
        {Array.from({ length: 15 }, (_, i) => (
          <ellipse
            key={i}
            cx="390"
            cy="310"
            rx={270 + i * 7}
            ry={195 + i * 6}
            transform={`rotate(${-28 + i * 2} 390 310)`}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.72 - i * 0.04}
          />
        ))}
      </svg>
      <div className="overflow-clip rounded-xl border border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)] shadow-[var(--arena-shadow-lg)]">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--arena-border-subtle)] bg-[var(--arena-bg-subtle)] px-5 py-4 sm:px-7">
          <h2 id="preview-title" className="text-lg font-semibold tracking-tight">
            AI War Room
          </h2>
          <p className="text-sm text-[var(--arena-text-secondary)]">Sample preview</p>
        </header>

        <section className="space-y-3 px-5 pt-5 pb-6 sm:px-7">
          <h3 className="text-sm font-medium text-[var(--arena-text-secondary)]">
            Submission excerpt
          </h3>
          <blockquote className="text-lg leading-relaxed text-pretty sm:text-xl">
            “Our booking pilot will{" "}
            <mark className="rounded-sm bg-[var(--arena-accent-primary-soft)] px-1 text-[var(--arena-status-info-fg)]">
              cut room conflicts by 50%
            </mark>
            .”
          </blockquote>
        </section>

        <section className="px-5 pb-6 sm:px-7">
          <div
            role="tablist"
            aria-label="Judge panel preview"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--arena-border-subtle)] text-sm font-medium sm:gap-x-6"
          >
            {JUDGE_ORDER.map((id) => {
              const judge = PREVIEW_PANELS[id];
              const isSelected = id === selected;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelected(id)}
                  className={`arena-nav-link -mb-px flex min-h-11 cursor-pointer items-center gap-1.5 border-b-2 pb-2 transition-colors ${
                    judge.colorClass
                  } ${isSelected ? "border-current font-semibold" : "border-transparent opacity-80 hover:opacity-100"}`}
                >
                  {isSelected && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="size-4"
                    >
                      <path d="M3 8v4m4-8v12m5-10v8m4-6v4" strokeLinecap="round" />
                    </svg>
                  )}
                  {isSelected ? judge.activeLabel : judge.tabLabel}
                </button>
              );
            })}
          </div>
          <div key={selected} role="tabpanel" className="arena-reveal">
            <p className="mt-4 text-lg leading-snug font-medium text-pretty sm:text-xl">
              {current.question}
            </p>
          </div>
        </section>

        <section
          key={`note-${selected}`}
          className="arena-reveal space-y-2 border-t border-[var(--arena-border-subtle)] bg-[var(--arena-bg-subtle)] px-5 py-4 sm:px-7"
        >
          <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold">
            {current.criterion}
            <span className="font-normal text-[var(--arena-text-secondary)] tabular-nums">
              {current.weight}
            </span>
          </h3>
          <p className="text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            <strong className={`font-medium ${current.colorClass}`}>{current.noteTitle}</strong>{" "}
            {current.noteBody}
          </p>
        </section>
      </div>
    </aside>
  );
}
