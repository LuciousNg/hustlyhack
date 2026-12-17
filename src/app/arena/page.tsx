import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui";
import { ChallengeCatalog } from "@/features/arena/challenge-catalog";
import { arenaCatalog } from "@/features/arena/arena-catalog";

export const metadata: Metadata = { title: "Arena" };

export default function ArenaPage() {
  const challenges = arenaCatalog();

  return (
    <section aria-labelledby="arena-heading" className="space-y-8">
      <header className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label="Practice Catalog" tone="info" />
          <Badge label="Synthetic & Public Materials" tone="neutral" />
        </div>
        <h1
          id="arena-heading"
          className="text-3xl font-semibold tracking-tight text-[var(--arena-text-primary)] sm:text-4xl"
        >
          Arena
        </h1>
        <p className="text-lg leading-relaxed text-[var(--arena-text-secondary)]">
          Select a practice challenge to inspect its brief, constraints, and weighted rubric before
          starting a rehearsal session.
        </p>
        <p className="text-sm text-[var(--arena-text-muted)]">
          Choose a challenge marked War Room to defend your submission. Sprint-only prompts stay in your browser.
        </p>
      </header>

      <ChallengeCatalog challenges={challenges} />

      <div>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg px-2 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 transition-colors duration-150 hover:text-[var(--arena-accent-primary-hover)]"
        >
          Return home
        </Link>
      </div>
    </section>
  );
}
