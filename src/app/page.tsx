import type { CSSProperties } from "react";
import Link from "next/link";

const steps = [
  ["Challenge", "Read the brief and rubric.", "140ms"],
  ["Solo Sprint", "Draft a timed response.", "190ms"],
  ["AI War Room", "Defend your claims.", "230ms"],
  ["Final Verdict", "Review your scorecard.", "260ms"],
] as const;

function RehearsalPreview() {
  return (
    <aside aria-labelledby="preview-title" className="arena-choreo-card relative isolate min-w-0">
      <svg aria-hidden="true" viewBox="0 0 780 620"
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 hidden w-[135%] max-w-none -translate-1/2 text-[var(--arena-border-subtle)] lg:block">
        {Array.from({ length: 15 }, (_, i) => (
          <ellipse key={i} cx="390" cy="310" rx={270 + i * 7} ry={195 + i * 6}
            transform={`rotate(${-28 + i * 2} 390 310)`} fill="none" stroke="currentColor" strokeOpacity={0.72 - i * 0.04} />
        ))}
      </svg>
      <div className="overflow-clip rounded-xl border border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)] shadow-[var(--arena-shadow-lg)]">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--arena-border-subtle)] bg-[var(--arena-bg-subtle)] px-5 py-4 sm:px-7">
          <h2 id="preview-title" className="text-lg font-semibold tracking-tight">AI War Room</h2>
          <p className="text-sm text-[var(--arena-text-secondary)]">Sample preview</p>
        </header>

        <section className="space-y-3 px-5 pt-5 pb-6 sm:px-7">
          <h3 className="text-sm font-medium text-[var(--arena-text-secondary)]">Submission excerpt</h3>
          <blockquote className="text-lg leading-relaxed text-pretty sm:text-xl">
            “Our booking pilot will <mark className="rounded-sm bg-[var(--arena-accent-primary-soft)] px-1 text-[var(--arena-status-info-fg)]">cut room conflicts by 50%</mark>.”
          </blockquote>
        </section>

        <section className="px-5 pb-6 sm:px-7">
          <ul aria-label="Judge panel" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--arena-border-subtle)] text-sm font-medium sm:gap-x-6">
            <li className="-mb-px flex items-center gap-1.5 border-b-2 border-current pb-3 text-[var(--arena-judge-investor-fg)]">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4">
                <path d="M3 8v4m4-8v12m5-10v8m4-6v4" strokeLinecap="round" />
              </svg>
              Investor asks
            </li>
            <li className="pb-3 text-[var(--arena-judge-skeptic-fg)]">Skeptic</li>
            <li className="pb-3 text-[var(--arena-judge-tech-fg)]">Technical Judge</li>
          </ul>
          <p className="mt-4 text-lg leading-snug font-medium text-pretty sm:text-xl">
            What evidence suggests the pilot can prevent half of those conflicts?
          </p>
        </section>

        <section className="space-y-2 border-t border-[var(--arena-border-subtle)] bg-[var(--arena-bg-subtle)] px-5 py-4 sm:px-7">
          <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold">
            Problem and evidence
            <span className="font-normal text-[var(--arena-text-secondary)] tabular-nums">25% weight</span>
          </h3>
          <p className="text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            <strong className="font-medium text-[var(--arena-judge-investor-fg)]">Evidence gap.</strong>{" "}
            The brief reports 8 conflicts in 40 requests. The proposal still needs support for its 50% target.
          </p>
        </section>
      </div>
    </aside>
  );
}

export default function HomePage() {
  return (
    <article className="arena-home flex w-full min-w-0 flex-col justify-center">
      <section aria-labelledby="home-heading"
        className="grid flex-1 items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-10">
        <header className="arena-choreo-lead space-y-6 sm:space-y-8">
          <h1 id="home-heading" className="max-w-[11ch] text-[clamp(3rem,6vw,5.5rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-[var(--arena-text-primary)]">
            Defend your ideas.
          </h1>
          <p className="max-w-[42ch] text-lg leading-relaxed text-pretty text-[var(--arena-text-secondary)] sm:text-xl">
            Rehearse with three AI judges and spot weak evidence.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/arena" className="arena-press inline-flex min-h-12 items-center justify-center rounded-lg bg-[var(--arena-accent-primary)] px-6 py-3 font-semibold text-[var(--arena-on-accent)] hover:bg-[var(--arena-accent-primary-hover)]">
              Open Arena
            </Link>
            <a href="#workflow" className="arena-nav-link inline-flex min-h-11 items-center rounded-sm font-medium underline decoration-[var(--arena-border-strong)] underline-offset-[0.35em] hover:text-[var(--arena-accent-primary)]">
              How it works
            </a>
          </div>
        </header>
        <RehearsalPreview />
      </section>

      <div className="border-t border-[var(--arena-border-subtle)] py-6 sm:py-8">
        <section
          id="workflow"
          tabIndex={-1}
          aria-labelledby="workflow-title"
          className="scroll-mt-4 rounded-xl border border-transparent p-4 transition-[border-color,background-color,box-shadow] duration-200 sm:p-5"
        >
          <h2 id="workflow-title" className="mb-4 text-sm font-medium text-[var(--arena-text-secondary)]">
            How the 4-step rehearsal works
          </h2>
          <ol className="grid gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, detail, delay], i) => (
              <li
                key={title}
                style={{ "--step-delay": delay } as CSSProperties}
                className="arena-choreo-step flex gap-4 sm:even:border-l sm:even:border-[var(--arena-border-subtle)] sm:even:pl-6 lg:not-first:border-l lg:not-first:border-[var(--arena-border-subtle)] lg:not-first:pl-6"
              >
                <span className="pt-0.5 font-mono text-sm text-[var(--arena-accent-primary)] tabular-nums">0{i + 1}</span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-[var(--arena-text-secondary)]">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
