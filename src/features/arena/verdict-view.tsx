"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Badge, Button, Card, ErrorState, LoadingState } from "@/components/ui";
import { RetryButton } from "./retry-button";
import type { VerdictFailure } from "./verdict";
import type { VerdictResponse } from "@/contracts/arena-api";
import type { Challenge, EvidenceReference, WarRoomTurn } from "@/types/arena";

export function VerdictRequestPanel({ loading, error, onRequest }: {
  loading: boolean;
  error?: VerdictFailure;
  onRequest: () => void;
}) {
  const feedback = useRef<HTMLElement>(null);
  useEffect(() => {
    if (error) feedback.current?.focus();
  }, [error]);

  if (loading) {
    return <LoadingState showSkeleton label="Reviewing your submission and four answers…"
      detail="Keep this page open while the panel checks the rubric." />;
  }
  if (error) {
    return (
      <section ref={feedback} tabIndex={-1} aria-label="Verdict unavailable">
        <ErrorState title="Your transcript is still here" message={error.message} />
        <RetryButton key={error.retryAt ?? 0} retryAt={error.retryAt ?? 0} onRetry={onRequest} />
      </section>
    );
  }
  return (
    <Card className="p-5">
      <h2 className="text-xl font-semibold">Ready for verdict</h2>
      <p className="mt-1 mb-4">Review your answered questions. Requesting feedback sends your submission and all four answers for evaluation.</p>
      <Button label="Get Final Verdict" onClick={onRequest} />
    </Card>
  );
}

function Quote({ reference, submission, turns }: { reference: EvidenceReference; submission: string; turns: WarRoomTurn[] }) {
  const source = reference.source === "submission" ? submission : turns[reference.turn - 1].answer;
  return (
    <figure className="border-l-2 border-[var(--arena-border-strong)] pl-4">
      <figcaption className="text-sm font-medium text-[var(--arena-text-secondary)]">
        {reference.source === "submission" ? "Submission" : `Answer ${reference.turn}`}
        <span className="ml-2 font-normal">UTF-16 [{reference.start}, {reference.end})</span>
      </figcaption>
      <blockquote className="whitespace-pre-wrap">“{source.slice(reference.start, reference.end)}”</blockquote>
    </figure>
  );
}

function Findings({ items, empty }: { items: string[]; empty: string }) {
  return items.length ? (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  ) : <p className="text-[var(--arena-text-secondary)]">{empty}</p>;
}

function TranscriptHighlights({ verdict, submission, turns }: {
  verdict: VerdictResponse["verdict"];
  submission: string;
  turns: WarRoomTurn[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <Card className="p-4">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(open => !open)}
        className="arena-press flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left font-semibold text-[var(--arena-text-primary)]"
      >
        <span>War Room Transcript Highlights</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          data-open={isOpen}
          className="arena-disclosure-chevron h-4 w-4 shrink-0 text-[var(--arena-text-secondary)]"
        >
          <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        id={panelId}
        data-open={isOpen}
        aria-hidden={!isOpen}
        inert={!isOpen || undefined}
        className="arena-disclosure-panel"
      >
        <div className="arena-disclosure-inner">
          <ol className="space-y-5 pt-4">
            {verdict.highlights.map((ref, i) => {
              const turn = ref.source === "answer" ? turns[ref.turn - 1] : turns.find(({ question }) =>
                question.evidence.source === "submission" &&
                question.evidence.start === ref.start && question.evidence.end === ref.end
              );
              return (
                <li key={i} className="space-y-2">
                  {turn && <p className="font-medium">Question {turn.question.turn}: {turn.question.question}</p>}
                  <Quote reference={ref} submission={submission} turns={turns} />
                  {turn && ref.source === "submission" && (
                    <p className="whitespace-pre-wrap"><strong>Your answer:</strong> {turn.answer}</p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </Card>
  );
}

type Props = {
  challenge: Challenge;
  response: VerdictResponse;
  turns: WarRoomTurn[];
  submission: string;
  onRetry: () => void;
};

export function VerdictView({ challenge, response, submission, turns, onRetry }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  const { verdict, mode } = response;
  const { criteria, status } = challenge.rubric;
  const names = new Map(criteria.map(item => [item.id, item.name]));
  const scores = new Map(verdict.criteria.map(item => [item.criterionId, item]));

  return (
    <article className="arena-reveal space-y-8 wrap-anywhere">
      <header className="space-y-3">
        <section className="flex flex-wrap items-center justify-between gap-3">
          <h1 ref={title} tabIndex={-1} className="scroll-mt-6 text-3xl font-semibold tracking-tight sm:text-[2.5rem]">
            Final Verdict
          </h1>
          {mode === "mock" ? <Badge label="Simulated AI" tone="warning" /> : <Badge label="Live AI" tone="info" />}
        </section>
        <p className="font-medium">{challenge.title}</p>
        <p>{verdict.notice}</p>
      </header>

      <Card className="p-5 sm:p-6">
        <section className="grid items-start gap-6 sm:grid-cols-[1fr_2fr]">
          <section className="space-y-2">
            <h2 className="font-semibold">Weighted total</h2>
            <p className="text-4xl font-semibold tracking-tight tabular-nums lg:text-5xl">{verdict.totalScore} / 100</p>
            {mode === "mock" && <p className="text-sm text-[var(--arena-status-warning-fg)]">Example scores only. Your work was not graded.</p>}
          </section>
          <section className="space-y-2">
            <h2 className="font-semibold">Confidence and limitations</h2>
            <Badge label={`${verdict.confidence} confidence`} tone="neutral" />
            <Findings items={verdict.limitations} empty="No limitations supplied." />
          </section>
        </section>
      </Card>

      <section className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-semibold">Rubric Scorecard</h2>
          <Badge label={status === "simulation" ? "Simulation rubric" : "Authorized rubric"} />
        </header>
        <Card className="divide-y divide-[var(--arena-border-subtle)]">
          {criteria.map(criterion => {
            // The shared validator requires exact coverage of the canonical rubric.
            const { score, evidence, rationale } = scores.get(criterion.id)!;
            return (
              <section key={criterion.id} className="grid gap-4 p-5 sm:grid-cols-[1fr_2fr] sm:gap-6 sm:p-6">
                <header className="space-y-2">
                  <h3 className="text-lg font-semibold">{criterion.name}</h3>
                  <p className="text-sm tabular-nums text-[var(--arena-text-secondary)]">Weight {criterion.weight}%</p>
                  <p className="text-2xl font-semibold tabular-nums">{score} / {criterion.scale.max}</p>
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--arena-bg-subtle)]"
                  >
                    <div
                      className="arena-score-bar h-full rounded-full bg-[var(--arena-accent-primary)]"
                      style={{
                        width: `${Math.max(0, Math.min(100, (score / criterion.scale.max) * 100))}%`,
                      }}
                    />
                  </div>
                </header>
                <section className="min-w-0 space-y-3">
                  {evidence.kind === "observed" ? (
                    <>
                      <Badge label="Observation" tone="info" />
                      {evidence.references.map((ref, i) => <Quote key={i} reference={ref} submission={submission} turns={turns} />)}
                    </>
                  ) : (
                    <>
                      <Badge label="Insufficient Evidence" tone="warning" />
                      <p>{evidence.reason}</p>
                    </>
                  )}
                  <Badge label="Inference" />
                  <p>{rationale}</p>
                </section>
              </section>
            );
          })}
        </Card>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Card className="space-y-3 p-5">
          <h2 className="text-xl font-semibold">Strongest Arguments</h2>
          <Findings items={verdict.strengths} empty="The panel listed no strengths for this session." />
        </Card>
        <Card className="space-y-3 p-5">
          <h2 className="text-xl font-semibold">Critical Gaps</h2>
          <Findings items={verdict.gaps} empty="The panel listed no gaps for this session." />
        </Card>
      </section>

      <TranscriptHighlights verdict={verdict} submission={submission} turns={turns} />

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Next Practice Actions</h2>
        <ol className="divide-y divide-[var(--arena-border-strong)]">
          {verdict.actions.map(item => (
            <li key={item.priority} className="flex items-start gap-4 py-4">
              <strong className="text-xl tabular-nums text-[var(--arena-accent-primary)]">{item.priority}.</strong>
              <section className="min-w-0">
                <p className="font-medium">{item.action}</p>
                <p className="mt-1 text-sm text-[var(--arena-text-secondary)]">
                  {item.criterionIds.map(id => names.get(id)).join(", ")}
                </p>
              </section>
            </li>
          ))}
        </ol>
        <footer className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-lg text-sm text-[var(--arena-text-secondary)]">
            Keep your draft and reset the timer. This scorecard and transcript will close.
          </p>
          <Button label="Improve & Retry" onClick={onRetry} />
        </footer>
      </section>
    </article>
  );
}
