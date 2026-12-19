import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui";
import { ChallengeResource } from "@/features/arena/challenge-resource";

import { getChallengeRepository } from "@/lib/challenge-repository";
import { resolveHustlyspaceNavigation } from "@/lib/hustlyspace-integration";

export const metadata: Metadata = { title: "Arena", referrer: "no-referrer" };

type ArenaQuery = Record<string, string | string[] | undefined>;

export default async function ArenaPage({ searchParams }: { searchParams: Promise<ArenaQuery> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.append(key, value);
    else for (const entry of value ?? []) query.append(key, entry);
  }
  const { selectedChallengeId, returnHref } = resolveHustlyspaceNavigation(query, getChallengeRepository().listChallenges());
  return (
    <div className="space-y-8">
      {returnHref && (
        <a href={returnHref} rel="noreferrer" className="arena-nav-link inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">
          Return to competition on Hustlyspace
        </a>
      )}
      {!selectedChallengeId && <header className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label="Practice Catalog" tone="info" />
        </div>
        <h1
          id="arena-heading"
          className="text-3xl font-semibold tracking-tight text-[var(--arena-text-primary)] sm:text-4xl"
        >
          Arena
        </h1>
        <p className="text-lg leading-relaxed text-[var(--arena-text-secondary)]">
          Choose a challenge to inspect its brief, constraints, and weighted rubric.
        </p>
      </header>}

      <ChallengeResource key={selectedChallengeId ?? "catalog"} id={selectedChallengeId ?? undefined} />

      <div>
        <Link
          href="/"
          className="arena-nav-link inline-flex min-h-11 items-center rounded-lg px-2 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 hover:text-[var(--arena-accent-primary-hover)]"
        >
          Return home
        </Link>
      </div>
    </div>
  );
}
