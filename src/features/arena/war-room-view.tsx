"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { Badge, Button, Card, Dialog, ErrorState, LoadingState, Textarea } from "@/components/ui";
import { LIMITS, TURN_PERSONAS, type AiMode, type VerdictResponse, type VerdictRequest } from "@/contracts/arena-api";
import { requestVerdict } from "./verdict";
import { VerdictRequestPanel } from "./verdict-view";
import { JUDGE_PERSONAS, type Challenge, type JudgePersona, type JudgeQuestion } from "@/types/arena";
import { answered, initialRoom, requestQuestion, roomReducer, validAnswer } from "./war-room";

const judges = {
  investor: { name: "The Investor", focus: "Value and adoption", tone: "investor" },
  skeptic: { name: "The Skeptic", focus: "Risks and assumptions", tone: "skeptic" },
  technical_judge: { name: "The Technical Judge", focus: "Feasibility and execution", tone: "technical" },
} as const;

export function ModeBadge({ mode }: { mode?: AiMode }) {
  if (!mode) return <Badge label="Mode unconfirmed" />;
  return mode === "live"
    ? <Badge label="Live AI" tone="info" />
    : <Badge label="Simulated AI (Mock)" tone="warning" />;
}

function Panel({ active, thinking }: { active?: JudgePersona; thinking: boolean }) {
  return (
    <ul aria-label="Judges" className="grid gap-2 sm:grid-cols-3 sm:gap-4">
      {JUDGE_PERSONAS.map(id => {
        const judge = judges[id];
        const current = id === active;
        return (
          <li key={id} aria-current={current || undefined}>
            <Card variant={current ? "default" : "subtle"} className="h-full p-3 sm:p-4">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <Badge label={judge.name} tone={current ? judge.tone : "neutral"} />
                {current && <strong className="text-sm">{thinking ? "Thinking…" : "Speaking"}</strong>}
              </header>
              <p className="mt-2 hidden text-sm text-[var(--arena-text-secondary)] sm:block">{judge.focus}</p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

export function QuestionBlock({ question }: { question: JudgeQuestion }) {
  const judge = judges[question.persona];
  const evidence = question.evidence;
  return (
    <section className="space-y-3 wrap-anywhere">
      <header className="flex flex-wrap items-center gap-2 text-sm text-[var(--arena-text-secondary)]">
        <Badge label={judge.name} tone={judge.tone} />
        {question.turn === 1 ? "Opening question" : `Question ${question.turn} of ${TURN_PERSONAS.length}`}
        {question.followUpToTurn && ` · Follow-up to answer ${question.followUpToTurn}`}
      </header>
      <h2 className="text-xl leading-snug font-semibold">{question.question}</h2>
      <figure className="rounded-lg bg-[var(--arena-bg-subtle)] p-4">
        <figcaption className="mb-1 text-sm font-medium text-[var(--arena-text-secondary)]">
          Anchored Claim / Evidence · {evidence.source === "submission" ? "Submission" : `Answer ${evidence.turn}`}
        </figcaption>
        <blockquote className="whitespace-pre-wrap">“{evidence.quote}”</blockquote>
      </figure>
    </section>
  );
}

type Props = {
  challenge: Challenge;
  submission: string;
  onExit: () => void;
  onVerdict: (response: VerdictResponse, turns: VerdictRequest["turns"]) => void;
};

export function WarRoom({ challenge, submission, onExit, onVerdict }: Props) {
  const [room, dispatch] = useReducer(roomReducer, initialRoom);
  const [leaving, setLeaving] = useState(false);
  const sessionId = useRef("");
  const current = useRef<HTMLElement>(null);
  const feedback = useRef<HTMLElement>(null);
  const { pending, draft, turns, status, mode } = room;
  const loading = status === "loading";
  const ready = status === "ready";
  const nextIndex = pending?.turn ?? 0;
  const active = loading ? TURN_PERSONAS[nextIndex] : pending?.persona;
  const send = () => dispatch({ type: "send" });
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
      { sessionId: sessionId.current, challengeId: challenge.id, submission, turns },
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
    // Defer until the effect survives React's development setup/cleanup cycle.
    const start = window.setTimeout(async () => {
      sessionId.current ||= crypto.getRandomValues(new Uint32Array(4)).join("-");
      const request = {
        sessionId: sessionId.current, challengeId: challenge.id, submission, turns: answered(room),
      };
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(130_000)]);
      const result = await requestQuestion(request, challenge, signal, room.mode);
      if (!controller.signal.aborted) dispatch(result);
    }, 0);
    return () => {
      window.clearTimeout(start);
      controller.abort();
    };
  }, [room, challenge, submission]);

  useEffect(() => {
    if (pending || ready) current.current?.focus();
  }, [pending, ready]);

  useEffect(() => {
    if (status === "failed") feedback.current?.focus();
  }, [status]);

  return (
    <article className="space-y-5">
      <header className="space-y-2">
        <section className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-[2.5rem]">AI War Room</h1>
          <ModeBadge mode={mode} />
        </section>
        <p className="text-[var(--arena-text-secondary)]">{challenge.title}</p>
        <p className="text-sm font-medium tabular-nums">
          {turns.length} of {TURN_PERSONAS.length} answered · {ready ? "Ready for verdict" :
            loading ? "Preparing question" : pending ? `Your answer to question ${pending.turn}` : "Waiting for the panel"}
        </p>
        <ol className="flex gap-2" aria-label="Question progress">
          {TURN_PERSONAS.map((persona, i) => (
            <li key={i} aria-current={i === turns.length ? "step" : undefined}
              aria-label={`${i + 1}. ${judges[persona].name}${i < turns.length ? ", answered" : ""}`}
              className={`h-1.5 flex-1 rounded-full ${i < turns.length ? "bg-[var(--arena-accent-primary)]" : "bg-[var(--arena-border-strong)]"}`} />
          ))}
        </ol>
      </header>
      <Panel active={active} thinking={loading} />
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Your submission</summary>
        <p className="whitespace-pre-wrap wrap-anywhere">{submission}</p>
      </details>
      {turns.length > 0 && (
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
      )}
      <section ref={current} tabIndex={-1} className="scroll-mt-6 space-y-4"
        aria-label={ready ? "Ready for verdict" : pending?.question ?? "Opening question"}>
        {pending && (
          <Card className="p-4 sm:p-6">
            <QuestionBlock question={pending} />
            <form className="mt-5 space-y-3" onSubmit={event => { event.preventDefault(); send(); }}>
              <Textarea
                label={`Your answer to ${judges[pending.persona].name}`}
                description="Use public or fictional details. Keep personal information and secrets out of your answer."
                value={draft}
                isRequired
                isReadOnly={loading}
                rows={4}
                containerClassName="[&_textarea]:text-base"
                error={draft.length > LIMITS.answer ? `Remove ${draft.length - LIMITS.answer} characters.` :
                  draft && !draft.trim() ? "Enter more than spaces." : undefined}
                onChange={value => dispatch({ type: "write", value })}
              />
              <footer className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm tabular-nums">{draft.length} / {LIMITS.answer} characters</p>
                {status !== "failed" && (
                  <Button type="submit" label={nextIndex === TURN_PERSONAS.length ? "Finish answers" : "Send answer"}
                    isDisabled={loading || !validAnswer(draft)} />
                )}
              </footer>
            </form>
          </Card>
        )}
        {loading && active && (
          <LoadingState showSkeleton label={`${judges[active].name} is thinking…`}
            detail={pending ? "Reviewing your answer for the next question." : "Reading your submission."} />
        )}
        {room.error && (
          <section tabIndex={-1} ref={feedback} aria-label="Question request failed">
            <ErrorState title={pending ? "Your answer is still here" : "Couldn’t load the opening question"}
              message={room.error} onRetry={send} retryLabel="Retry" />
          </section>
        )}
        {ready && (
          <VerdictRequestPanel loading={evaluating} error={verdictError} onRequest={evaluate} />
        )}
      </section>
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
