import Link from "next/link";
import { RehearsalPreview } from "@/components/rehearsal-preview";
import { arenaChallenge } from "@/features/arena/arena-catalog";

const steps = [
  ["Challenge", "Read the brief and rubric."],
  ["Solo Sprint", "Draft a timed response."],
  ["AI War Room", "Defend your claims."],
  ["Final Verdict", "Review your scorecard."],
] as const;

export default function HomePage() {
  const rubric = arenaChallenge("campus-room-pilot")?.rubric ?? [];

  return (
    <article className="arena-home w-full min-w-0">
      <section aria-labelledby="home-heading" className="arena-hero" data-enter="">
        <header className="arena-choreo-lead">
          <h1 id="home-heading" className="max-w-[10ch] text-[clamp(3rem,6vw,5.25rem)] leading-[1.03] font-semibold tracking-[-0.055em] text-[var(--arena-text-primary)]">
            Defend your pitch.
          </h1>
          <p className="mt-6 max-w-[38ch] text-lg leading-relaxed text-pretty text-[var(--arena-text-secondary)] sm:text-xl">
            Practice your contest pitch with three AI judges. See which claims need stronger evidence.
          </p>
          <div className="mt-8 flex flex-col items-center gap-2 sm:flex-row sm:gap-7">
            <Link
              href="/arena"
              className="arena-press arena-cta w-full sm:w-auto"
              data-refract="1"
              data-refract-bezel-width="0.14"
              data-refract-bezel-depth="0.038"
              data-refract-aberration="0.14"
              data-refract-blur="5"
            >
              Open Arena
            </Link>
            <a href="#workflow" className="arena-nav-link inline-flex min-h-11 items-center gap-2 rounded-md font-medium hover:text-[var(--arena-accent-primary)]">
              How it works
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="m3 6 5 5 5-5" />
              </svg>
            </a>
          </div>
        </header>
        <RehearsalPreview rubric={rubric} />
      </section>

      <section id="workflow" tabIndex={-1} aria-labelledby="workflow-title" className="border-t border-[var(--arena-border-subtle)] py-14 sm:py-24">
        <h2 id="workflow-title" className="text-3xl font-semibold tracking-tight sm:text-5xl">
          How the rehearsal works
        </h2>
        <ol className="my-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, detail], i) => (
            <li key={title} className="border-l border-[var(--arena-border-strong)] pl-5">
              <span className="font-mono text-sm text-[var(--arena-accent-primary)] tabular-nums">0{i + 1}</span>
              <h3 className="mt-2 text-xl font-semibold">{title}</h3>
              <p className="mt-1 text-[var(--arena-text-secondary)]">{detail}</p>
            </li>
          ))}
        </ol>
        <section className="grid gap-8 border-t border-[var(--arena-border-subtle)] pt-10 lg:grid-cols-2">
          <header>
            <h3 className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">Reading your feedback</h3>
            <p className="max-w-[40ch] text-[var(--arena-text-secondary)]">
              In the room booking example, a judge tests the difference between a baseline and a prediction.
            </p>
          </header>
          <dl className="grid gap-5">
            <div><dt>Claim</dt><dd>“Our booking pilot will cut room conflicts by 50%.”</dd></div>
            <div><dt>Question</dt><dd>Which of the eight recorded conflicts would the pilot have prevented?</dd></div>
            <div><dt>Evidence gap</dt><dd>The brief counts past conflicts. It gives no estimate of how many the pilot could prevent.</dd></div>
          </dl>
        </section>
        <Link
          href="/arena"
          className="arena-press arena-cta mt-9 w-full sm:w-auto"
          data-refract="1"
          data-refract-bezel-width="0.14"
          data-refract-bezel-depth="0.038"
          data-refract-aberration="0.14"
          data-refract-blur="5"
        >
          Open Arena
        </Link>
      </section>
    </article>
  );
}
