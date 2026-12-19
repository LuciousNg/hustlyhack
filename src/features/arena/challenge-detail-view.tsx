"use client";

import Link from "next/link";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Badge, Button } from "@/components/ui";
import type { Challenge } from "@/types/arena";
import { ChallengeBrief, ChallengeSource } from "./challenge-brief";

export interface ChallengeDetailViewProps {
  challenge: Challenge;
}

export function ChallengeDetailView({ challenge }: ChallengeDetailViewProps) {
  return (
    <article aria-labelledby="challenge-title" className="space-y-8">
      <title>{challenge.title}</title>
      <meta name="description" content={challenge.description} />
      <Breadcrumbs label="Challenge navigation">
        <BreadcrumbItem>
          <Link className="inline-flex min-h-11 items-center" href="/">Home</Link>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <Link className="inline-flex min-h-11 items-center" href="/arena">Arena</Link>
        </BreadcrumbItem>
        <BreadcrumbItem isCurrent>{challenge.title}</BreadcrumbItem>
      </Breadcrumbs>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label={challenge.source.kind} tone="info" />
          <Badge label="War Room" tone="info" />
          <Badge label={challenge.domain} tone="neutral" />
          <Badge label={challenge.difficulty} tone="neutral" />
        </div>

        <h1
          id="challenge-title"
          className="text-3xl font-semibold tracking-tight text-[var(--arena-text-primary)] sm:text-4xl"
        >
          {challenge.title}
        </h1>

        <p className="max-w-3xl text-lg leading-relaxed text-[var(--arena-text-secondary)]">
          {challenge.description}
        </p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--arena-text-secondary)]">
          <span className="tabular-nums font-medium text-[var(--arena-text-primary)]">
            Sprint time limit: {challenge.durationMinutes} minutes
          </span>
          <ChallengeSource source={challenge.source} />
        </div>
      </header>

      <div
        className="arena-glass arena-glass-text arena-actions flex w-fit flex-wrap items-center gap-3 p-3"
        data-refract="1"
        data-refract-bezel-width="0.08"
        data-refract-bezel-depth="0.055"
        data-refract-aberration="0.18"
        data-refract-blur="14"
      >
        <Button
          label="Start Solo Sprint"
          variant="primary"
          size="lg"
          href={`/arena/${encodeURIComponent(challenge.id)}/sprint`}
        />
        <Link
          href="/arena"
          className="arena-nav-link inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 hover:text-[var(--arena-accent-primary-hover)]"
        >
          Back to catalog
        </Link>
      </div>

      <ChallengeBrief challenge={challenge} />
    </article>
  );
}
