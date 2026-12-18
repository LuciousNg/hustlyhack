"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Selector } from "@astryxdesign/core/Selector";
import { Badge, Button, Card } from "@/components/ui";
import {
  CHALLENGE_DIFFICULTIES,
  CHALLENGE_DOMAINS,
  getProvenanceMeta,
} from "./challenges";
import type { ChallengeSummary } from "./types";

export interface ChallengeCatalogProps {
  challenges: readonly ChallengeSummary[];
}

export function ChallengeCatalog({ challenges }: ChallengeCatalogProps) {
  const [domain, setDomain] = useState<string>("all");
  const [difficulty, setDifficulty] = useState<string>("all");

  const domainOptions = useMemo(
    () => [
      { value: "all", label: "All domains" },
      ...CHALLENGE_DOMAINS.map((item) => ({ value: item, label: item })),
    ],
    [],
  );

  const difficultyOptions = useMemo(
    () => [
      { value: "all", label: "All levels" },
      ...CHALLENGE_DIFFICULTIES.map((item) => ({ value: item, label: item })),
    ],
    [],
  );

  const filtered = useMemo(() => {
    return challenges.filter((challenge) => {
      if (domain !== "all" && challenge.domain !== domain) {
        return false;
      }
      if (difficulty !== "all" && challenge.difficulty !== difficulty) {
        return false;
      }
      return true;
    });
  }, [challenges, domain, difficulty]);

  const hasActiveFilters = domain !== "all" || difficulty !== "all";

  function handleResetFilters() {
    setDomain("all");
    setDifficulty("all");
  }

  return (
    <div className="space-y-6">
      <div
        className="arena-glass arena-glass-text arena-filters grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_15rem] lg:items-end"
        data-refract="1"
        data-refract-bezel-width="0.035"
        data-refract-bezel-depth="0.055"
        data-refract-aberration="0.18"
        data-refract-blur="14"
      >
        <Selector
          label="Domain"
          options={domainOptions}
          value={domain}
          onChange={(next) => setDomain(next ?? "all")}
          size="md"
        />
        <Selector
          label="Difficulty"
          options={difficultyOptions}
          value={difficulty}
          onChange={(next) => setDifficulty(next ?? "all")}
          size="md"
        />
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-1 lg:justify-end">
          <p role="status" className="tabular-nums text-sm text-[var(--arena-text-secondary)]">
            {filtered.length} of {challenges.length} shown
          </p>
          {hasActiveFilters ? (
            <Button
              label="Reset filters"
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
            />
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card variant="subtle" className="p-8">
          <EmptyState
            headingLevel={2}
            title="No challenges match these filters"
            description="Try clearing the domain or difficulty filter to view all available practice challenges."
            actions={
              <Button
                label="Clear filters"
                variant="secondary"
                onClick={handleResetFilters}
              />
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Practice challenges">
          {filtered.map((challenge) => {
            const provenance = getProvenanceMeta(challenge.provenance);
            return (
              <li key={challenge.id} className="arena-catalog-item arena-reveal flex">
                <Card
                  className={`arena-card-hover flex w-full flex-col justify-between p-6 ${
                    challenge.hasWarRoom ? "border-[var(--arena-status-info-border)]" : ""
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge label={provenance.label} tone={provenance.tone} />
                      <Badge label={challenge.hasWarRoom ? "War Room" : "Sprint only"} tone={challenge.hasWarRoom ? "info" : "neutral"} />
                      <span className="tabular-nums text-xs font-medium text-[var(--arena-text-secondary)]">
                        {challenge.durationMinutes} min sprint
                      </span>
                    </div>

                    <h2 className="text-xl font-semibold tracking-tight text-[var(--arena-text-primary)]">
                      {challenge.title}
                    </h2>

                    <p className="text-sm leading-relaxed text-[var(--arena-text-secondary)]">
                      {challenge.summary}
                    </p>
                  </div>

                  <div className="mt-5 space-y-4 border-t border-[var(--arena-border-subtle)] pt-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--arena-text-secondary)]">
                      <span>{challenge.domain}</span>
                      <span>{challenge.difficulty}</span>
                    </div>
                    <p className="text-sm text-[var(--arena-text-secondary)]">
                      {challenge.sourceLabel}
                    </p>
                    <p className="text-xs text-[var(--arena-text-muted)]">
                      {challenge.hasWarRoom
                        ? "Includes full AI War Room defense and Final Verdict scorecard."
                        : "Local sprint preview only. Choose a War Room challenge for AI defense."}
                    </p>
                    <Link
                      href={`/arena/${challenge.id}`}
                      className="arena-press inline-flex min-h-11 w-full items-center justify-center rounded-lg arena-primary px-4 py-2.5 text-sm font-medium sm:w-auto"
                      data-refract="1"
                      data-refract-bezel-width="0.14"
                      data-refract-bezel-depth="0.038"
                      data-refract-aberration="0.14"
                      data-refract-blur="5"
                    >
                      Inspect brief &amp; rubric
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
