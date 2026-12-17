"use client";

import Link from "next/link";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Badge, Button, Card } from "@/components/ui";
import {
  getProvenanceMeta,
  getRubricStatusMeta,
  getRubricTotalWeight,
} from "./challenges";
import type { ChallengeDetail } from "./types";

export interface ChallengeDetailViewProps {
  challenge: ChallengeDetail;
}

export function ChallengeDetailView({ challenge }: ChallengeDetailViewProps) {
  const provenance = getProvenanceMeta(challenge.provenance);
  const rubricStatus = getRubricStatusMeta(challenge.rubricStatus);
  const totalWeight = getRubricTotalWeight(challenge.rubric);

  return (
    <article aria-labelledby="challenge-title" className="space-y-8">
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
          <Badge label={provenance.label} tone={provenance.tone} />
          <Badge label={challenge.hasWarRoom ? "War Room" : "Sprint only"} tone={challenge.hasWarRoom ? "info" : "neutral"} />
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
          {challenge.summary}
        </p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--arena-text-secondary)]">
          <span className="tabular-nums font-medium text-[var(--arena-text-primary)]">
            Sprint time limit: {challenge.durationMinutes} minutes
          </span>
          <span>Source: {challenge.sourceLabel}</span>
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
          href={`/arena/${challenge.id}/sprint`}
        />
        <Link
          href="/arena"
          className="arena-nav-link inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 hover:text-[var(--arena-accent-primary-hover)]"
        >
          Back to catalog
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
            Challenge Brief
          </h2>
          <p className="mt-3 leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.brief}
          </p>

          <h3 className="mt-6 text-base font-semibold text-[var(--arena-text-primary)]">
            Expected Output
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.expectedOutput.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>

        <Card variant="subtle" className="p-6">
          <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
            Constraints
          </h2>
          <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.constraints.map((constraint) => (
              <li key={constraint}>{constraint}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
              Evaluation Rubric
            </h2>
            <p className="text-sm text-[var(--arena-text-secondary)]">
              {challenge.rubricNote}
            </p>
          </div>
          <Badge label={rubricStatus.label} tone={rubricStatus.tone} />
        </div>

        <div className="mt-5 overflow-x-auto">
          <table aria-label="Rubric criteria and weights" className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--arena-border-strong)] text-[var(--arena-text-primary)]">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Criterion
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  What Judges Look For
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Weight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--arena-border-subtle)]">
              {challenge.rubric.map((criterion) => (
                <tr key={criterion.id}>
                  <th scope="row" className="py-3.5 pr-4 text-left align-top font-medium text-[var(--arena-text-primary)]">
                    {criterion.title}
                  </th>
                  <td className="py-3.5 pr-4 align-top leading-relaxed text-[var(--arena-text-secondary)]">
                    {criterion.description}
                  </td>
                  <td className="tabular-nums py-3.5 text-right align-top font-medium text-[var(--arena-text-primary)]">
                    {criterion.weight}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--arena-border-strong)] font-semibold text-[var(--arena-text-primary)]">
                <td colSpan={2} className="py-3.5 pr-4">
                  Total Rubric Weight
                </td>
                <td className="tabular-nums py-3.5 text-right">
                  {totalWeight}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </article>
  );
}
