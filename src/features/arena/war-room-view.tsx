"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { GlassPane } from "@/components/glass-pane";
import { Drawer } from "@astryxdesign/core/Drawer";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Badge, Button, Card, Dialog, ErrorState, LoadingState, Textarea } from "@/components/ui";
import { LIMITS, TURN_PERSONAS, type AiMode, type VerdictResponse, type VerdictRequest } from "@/contracts/arena-api";
import { requestVerdict } from "./verdict";
import { VerdictRequestPanel } from "./verdict-view";
import { JUDGE_PERSONAS, type Challenge, type JudgePersona, type JudgeQuestion } from "@/types/arena";
import Link from "next/link";
import { initialRoom, requestQuestion, roomReducer, validAnswer } from "./war-room";

const judges = {
  investor: { name: "The Investor", focus: "Value and adoption", tone: "investor", icon: "M3 19h18M4 14l6-6 4 4 7-8m-6 0h6v6" },
  skeptic: { name: "The Skeptic", focus: "Risks and assumptions", tone: "skeptic", icon: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M10 7v3m0 3h.01" },
  technical_judge: { name: "The Technical Judge", focus: "Feasibility and execution", tone: "technical", icon: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" },
} as const;

export function ModeBadge({ mode }: { mode?: AiMode }) {
  if (!mode) return <Badge label="Mode unconfirmed" />;
  return mode === "live"
    ? <Badge label="Live AI" tone="info" />
    : <Badge label="Simulated AI" tone="warning" />;
}

function Panel({ active, thinking }: { active?: JudgePersona; thinking: boolean }) {
  return (
    <div
      className="arena-judges arena-glass arena-glass-text"
      data-judge-active={active ? judges[active].tone : "none"}
      data-refract="1"
      data-refract-bezel-width="0.035"
      data-refract-bezel-depth="0.055"
      data-refract-aberration="0.18"
      data-refract-blur="14"
    >
      {active && (
        <span
          aria-hidden="true"
          className="arena-lens-thumb arena-judges-thumb"
          data-refract="1"
          data-refract-bezel="9"
          data-refract-bezel-depth="0.065"
          data-refract-aberration="0.18"
          data-refract-blur="2"
        />
      )}
      <ul aria-label="Judges" className="arena-judges-list">
        {JUDGE_PERSONAS.map(id => {
          const judge = judges[id];
          const current = id === active;
          return (
            <li key={id} data-judge={judge.tone} aria-current={current || undefined}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={judge.icon} />
              </svg>
              <div>
                <h2 className="font-semibold">{judge.name}</h2>
                <p className="mt-1 hidden text-sm text-[var(--arena-text-secondary)] lg:block">{judge.focus}</p>
              </div>
              {current && <strong>{thinking ? "Thinking…" : "Speaking"}</strong>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function QuestionBlock({ question, onEvidence }: {
  question: JudgeQuestion;
  onEvidence?: () => void;
}) {
  const judge = judges[question.persona];
  const evidence = question.evidence;
  return (
    <section data-judge={judge.tone} className="arena-question space-y-3 wrap-anywhere">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--arena-text-secondary)]">
        <Badge label={judge.name} tone={judge.tone} />
        <span>{question.turn === 1 ? "Opening question" : `Question ${question.turn} of ${TURN_PERSONAS.length}`}</span>
        {question.followUpToTurn && <Badge label={`Follow-up to answer ${question.followUpToTurn}`} tone="neutral" />}
      </header>
      <h2 className="text-xl leading-snug font-semibold">{question.question}</h2>
      <figure className="rounded-lg bg-[var(--arena-bg-subtle)] p-4">
        <figcaption className="mb-1 flex flex-wrap items-center gap-x-2 text-sm font-medium text-[var(--arena-text-secondary)]">
          <span>Anchored Claim / Evidence</span>
          <span className="text-[var(--arena-text-muted)]">({evidence.source === "submission" ? "Submission" : `Answer ${evidence.turn}`})</span>
        </figcaption>
        <blockquote className="whitespace-pre-wrap">“{evidence.quote}”</blockquote>
        {onEvidence && (
          <button type="button" onClick={onEvidence}
            className="arena-press mt-1 min-h-11 cursor-pointer text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4">
            View evidence in context
          </button>
        )}
      </figure>
    </section>
  );
}

function RetryQuestion({ retryAt, onRetry }: { retryAt: number; onRetry: () => void }) {
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [waiting]);
  return <Button variant="secondary" label={waiting ? `Retry in ${seconds}s` : "Retry"} isDisabled={waiting} onClick={onRetry} />;
}

type Props = {
  challenge: Challenge;
  submission: string;
  sessionId: string;
  onProgress: (update: Extract<import("./session").SessionAction, { type: "progress" }>) => void;
  onExit: () => void;
  onVerdict: (response: VerdictResponse, turns: VerdictRequest["turns"]) => void;
};

export function WarRoom({ challenge, submission, sessionId, onProgress, onExit, onVerdict }: Props) {
  const [room, dispatch] = useReducer(roomReducer, initialRoom);
  const [leaving, setLeaving] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const highlight = useRef<HTMLElement>(null);
  const current = useRef<HTMLElement>(null);
  const feedback = useRef<HTMLElement>(null);
  const { pending, draft, turns, status, mode } = room;
  useEffect(() => {
    if (pending || turns.length) onProgress({ type: "progress", turns, pending: pending ?? null });
  }, [turns, pending, onProgress]);
  const loading = status === "loading";
  const ready = status === "ready";
  const evidence = pending?.evidence;
  const source = evidence?.source === "answer" ? turns[evidence.turn - 1].answer : submission;
  const progress = turns.length;
  const nextIndex = pending?.turn ?? 0;
  const active = loading ? TURN_PERSONAS[progress] : pending?.persona;
  const submittedRoom = useRef<typeof room | null>(null);
  const questionController = useRef<AbortController | null>(null);
  function send() {
    if (submittedRoom.current === room || questionController.current || (room.error?.retryAt ?? 0) > Date.now()) return;
    if (status !== "failed" && (status !== "answering" || !validAnswer(draft))) return;
    submittedRoom.current = room;
    dispatch({ type: "send" });
  }

  function cancelQuestion() {
    questionController.current?.abort();
    dispatch({ type: "failed", message: "Stopped waiting for the question. You can retry this turn." });
  }
  const inFlight = useRef<AbortController | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [verdictError, setVerdictError] = useState<string>();

  useEffect(() => () => inFlight.current?.abort(), []);

  async function evaluate() {
    if (!ready || !mode || inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setEvaluating(true);
    setVerdictError(undefined);
    const result = await requestVerdict(
      { sessionId, challengeId: challenge.id, submission, turns },
      challenge, mode, AbortSignal.any([controller.signal, AbortSignal.timeout(130_000)]),
    );
    if (controller.signal.aborted) return;
    if (result.ok) {
      onVerdict(result.value, turns);
      return;
    }
    inFlight.current = null;
    setEvaluating(false);
    setVerdictError(result.message);
  }

  useEffect(() => {
    if (room.status !== "loading") return;
    const controller = new AbortController();
    questionController.current = controller;
    // Defer until the effect survives React's development setup/cleanup cycle.
    const start = window.setTimeout(async () => {
      const request = {
        sessionId, challengeId: challenge.id, submission, turns: room.turns,
      };
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(130_000)]);
      const result = await requestQuestion(request, challenge, signal, room.mode);
      if (!controller.signal.aborted && questionController.current === controller) dispatch(result);
    }, 0);
    return () => {
      if (questionController.current === controller) questionController.current = null;
      window.clearTimeout(start);
      controller.abort();
    };
  }, [room, challenge, submission, sessionId]);

  useEffect(() => {
    if (pending || ready) current.current?.focus();
  }, [pending, ready]);

  useEffect(() => {
    if (status === "failed") feedback.current?.focus();
  }, [status]);

  useEffect(() => {
    if (!showEvidence) return;
    const frame = requestAnimationFrame(() => highlight.current?.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, [showEvidence]);

  return (
    <article className="arena-room space-y-5" data-judge={active && judges[active].tone}>
      <header className="grid items-center gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          <section className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-[2.5rem]">AI War Room</h1>
            <ModeBadge mode={mode} />
          </section>
          <p className="text-[var(--arena-text-secondary)]">{challenge.title}</p>
        </div>
        <div className="space-y-3">
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm font-medium tabular-nums">
            <span>{progress} of {TURN_PERSONAS.length} {loading ? "submitted" : "answered"}</span>
            <span className="text-[var(--arena-text-secondary)]">
              {ready ? "Ready for verdict" :
                loading ? "Preparing question" : pending ? `Your answer to question ${pending.turn}` : "Waiting for the panel"}
            </span>
          </p>
          <ol className="arena-progress flex gap-2" aria-label="Question progress">
            {TURN_PERSONAS.map((persona, i) => (
              <li key={i} aria-current={i === progress ? "step" : undefined}
                aria-label={`${i + 1}. ${judges[persona].name}${i < progress ? ", answered" : ""}`}
                className={`h-1.5 flex-1 rounded-full ${i < progress ? "bg-[var(--arena-accent-primary)]" : "bg-[var(--arena-border-strong)]"}`} />
            ))}
          </ol>
        </div>
      </header>
      <Panel active={active} thinking={loading} />
      <section ref={current} tabIndex={-1} className="arena-optics scroll-mt-6 space-y-4"
        aria-label={ready ? "Ready for verdict" : loading ? "Preparing question" : pending?.question ?? "Opening question"}>
        {pending && !loading && (
          <GlassPane key={pending.turn} className="arena-reveal arena-turn">
            <QuestionBlock question={pending} onEvidence={() => setShowEvidence(true)} />
            <form className="space-y-3" onSubmit={event => { event.preventDefault(); send(); }}>
              <Textarea
                label={`Your answer to ${judges[pending.persona].name}`}
                description="Use public or fictional details. Keep personal information and secrets out of your answer."
                value={draft}
                isRequired
                rows={6}
                placeholder="Explain your reasoning and cite supporting evidence."
                containerClassName="arena-field [&_textarea]:text-base"
                error={draft.length > LIMITS.answer ? `Remove ${draft.length - LIMITS.answer} characters.` :
                  draft && !draft.trim() ? "Enter more than spaces." : undefined}
                onChange={value => dispatch({ type: "write", value })}
              />
              <footer className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm tabular-nums">{draft.length} / {LIMITS.answer} characters</p>
                {status !== "failed" && (
                  <Button type="submit" label={nextIndex === TURN_PERSONAS.length ? "Finish answers" : "Send answer"}
                    isDisabled={!validAnswer(draft)} />
                )}
              </footer>
            </form>
          </GlassPane>
        )}
        {loading && active && (
          <GlassPane className="arena-turn">
            <LoadingState showSkeleton label={`${judges[active].name} is thinking…`}
              detail={turns.length ? "Reviewing your answer for the next question." : "Reading your submission."} />
            <Button label="Stop waiting" variant="secondary" onClick={cancelQuestion} />
            <section aria-hidden="true" className="space-y-4">
              <Skeleton height={116} />
              <Skeleton height={18} width="40%" />
              <Skeleton height={108} />
            </section>
          </GlassPane>
        )}
        {room.error && (
          <section tabIndex={-1} ref={feedback} aria-label="Question request failed">
            <ErrorState title={turns.length ? "Your answer is still here" : "Couldn’t load the opening question"}
              message={room.error.message} />
            {room.error.code === "CHALLENGE_NOT_FOUND" ? (
              <Link href="/arena" className="arena-nav-link inline-flex min-h-11 items-center underline">Return to catalog</Link>
            ) : <RetryQuestion key={room.error.retryAt ?? 0} retryAt={room.error.retryAt ?? 0} onRetry={send} />}
          </section>
        )}
        {ready && (
          <VerdictRequestPanel loading={evaluating} error={verdictError} onRequest={evaluate} />
        )}
      </section>
      <div className="arena-reference">
        <details>
          <summary>Your submission</summary>
          <p className="whitespace-pre-wrap wrap-anywhere">{submission}</p>
        </details>
        {turns.length > 0 && (
          <details>
            <summary>Answered questions ({turns.length})</summary>
            <ol aria-label="Answered questions" className="space-y-4">
              {turns.map(({ question, answer }) => (
                <li key={question.turn}>
                  <Card className="p-4 sm:p-6">
                    <QuestionBlock question={question} />
                    <h3 className="mt-5 font-semibold">Your answer</h3>
                    <p className="whitespace-pre-wrap wrap-anywhere">{answer}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
      {evidence && (
        <Drawer label="Evidence in context" isOpen={showEvidence} onOpenChange={setShowEvidence} padding={5}>
          <header
            className="arena-glass arena-glass-text sticky top-0 mb-3 flex flex-wrap items-center justify-between gap-2 p-3"
            data-refract="1"
            data-refract-bezel-width="0.07"
            data-refract-bezel-depth="0.055"
            data-refract-aberration="0.18"
            data-refract-blur="14"
          >
            <h2 className="text-lg font-semibold">{evidence.source === "answer" ? `Answer ${evidence.turn}` : "Submission"}</h2>
            <Button label="Close evidence" variant="secondary" onClick={() => setShowEvidence(false)} />
          </header>
          <p className="whitespace-pre-wrap wrap-anywhere">{source.slice(0, evidence.start)}<mark ref={highlight}
            className="bg-[var(--arena-accent-primary-soft)] font-semibold text-[var(--arena-accent-primary)] underline underline-offset-4">{source.slice(evidence.start, evidence.end)}</mark>{source.slice(evidence.end)}</p>
        </Drawer>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--arena-text-secondary)]">Answers last until you leave or reload this page.</p>
        <Button label="Return to draft" variant="secondary" onClick={() => setLeaving(true)} />
      </footer>
      <Dialog title="Leave the War Room?" isOpen={leaving} onOpenChange={setLeaving}>
        <p>Your sprint draft will stay available. Leaving clears these questions and answers.</p>
        <footer className="mt-4 flex flex-wrap justify-end gap-3">
          <Button label="Stay" variant="secondary" onClick={() => setLeaving(false)} />
          <Button label="Leave session" onClick={onExit} />
        </footer>
      </Dialog>
    </article>
  );
}
