import Link from "next/link";
import { Badge, Card } from "@/components/ui";

export default function HomePage() {
  return (
    <section aria-labelledby="home-heading" className="max-w-3xl space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label="AI War Room" tone="info" />
          <Badge label="UI Foundation" tone="neutral" />
        </div>
        <h1
          id="home-heading"
          className="text-3xl leading-tight font-semibold tracking-tight text-[var(--arena-text-primary)] sm:text-5xl"
        >
          Prepare to defend your work.
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-[var(--arena-text-secondary)]">
          HUSTLY SHADOW-ARENA is a planned rehearsal space for students preparing for competitions.
          Work independently, face questions about your submission and identify what to improve.
        </p>
        <p className="max-w-2xl leading-relaxed text-[var(--arena-text-secondary)]">
          This initial shell provides navigation and foundational UI components only. Challenges,
          timed practice, AI questions and scorecards are not implemented yet.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/arena"
          className="inline-flex min-h-11 items-center rounded-lg bg-[var(--arena-accent-primary)] px-5 py-3 text-base font-medium text-white transition-colors duration-150 hover:bg-[var(--arena-accent-primary-hover)]"
        >
          Open Arena
        </Link>
      </div>

      <Card variant="subtle" className="p-6">
        <h2 className="text-base font-semibold text-[var(--arena-text-primary)]">
          Planned War Room Perspectives
        </h2>
        <p className="mt-1.5 text-sm text-[var(--arena-text-secondary)]">
          Once live AI evaluation is connected in a later phase, each submission will be examined
          from three distinct angles:
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge label="Investor" tone="investor" />
          <Badge label="Skeptic" tone="skeptic" />
          <Badge label="Technical Judge" tone="technical" />
        </div>
      </Card>
    </section>
  );
}
