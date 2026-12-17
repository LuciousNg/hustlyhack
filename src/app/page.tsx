import type { CSSProperties } from "react";
import Link from "next/link";
import { RehearsalPreview } from "@/components/rehearsal-preview";

const steps = [
  ["Challenge", "Read the brief and rubric.", "140ms"],
  ["Solo Sprint", "Draft a timed response.", "190ms"],
  ["AI War Room", "Defend your claims.", "230ms"],
  ["Final Verdict", "Review your scorecard.", "260ms"],
] as const;

export default function HomePage() {
  return (
    <article className="arena-home arena-home-ground flex w-full min-w-0 flex-col justify-center">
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

      <div className="py-5 sm:py-7">
        <section
          id="workflow"
          tabIndex={-1}
          aria-labelledby="workflow-title"
          className="arena-surface-card scroll-mt-4 rounded-xl border border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)]/80 p-5 transition-[border-color,background-color,box-shadow] duration-200 sm:p-6"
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
