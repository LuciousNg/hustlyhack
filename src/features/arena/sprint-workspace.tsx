"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "@astryxdesign/core/Drawer";
import { Badge, Button, Card, Dialog, Textarea } from "@/components/ui";
import { getProvenanceMeta } from "./challenges";
import { draftError, MAX_CHARACTERS, timeLeft } from "./session";
import { SprintSession, useSession } from "./sprint-session";
import { WarRoom } from "./war-room-view";
import { VerdictView } from "./verdict-view";
import type { ChallengeDetail } from "./types";

type Props = { challenge: ChallengeDetail };

function Countdown({ challenge }: Props) {
  const { state, dispatch } = useSession();
  const [now, setNow] = useState(0);
  const running = state.deadline !== null;
  const seconds = Math.ceil(timeLeft(state, now) / 1000);
  const expired = seconds === 0;
  const paused = state.remainingMs < challenge.durationMinutes * 60000;

  useEffect(() => {
    if (!running || expired) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 250);
    queueMicrotask(tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running, expired]);

  return (
    <section
      aria-label="Sprint timer"
      className="arena-glass arena-glass-text flex min-h-14 flex-wrap items-center gap-4 px-5 py-3"
      data-refract="1"
      data-refract-bezel-width="0.06"
      data-refract-bezel-depth="0.055"
      data-refract-aberration="0.18"
      data-refract-blur="14"
    >
      <div className="min-w-[6rem]">
        <p className="text-sm text-[var(--arena-text-secondary)]">
          {expired ? "Time’s up" : running ? "Time left" : paused ? "Paused" : "Sprint time"}
        </p>
        <p role="timer" className="font-mono text-3xl font-semibold tabular-nums">
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
        </p>
      </div>
      {expired ? (
        <p role="alert" className="max-w-48 text-sm text-[var(--arena-status-warning-fg)]">
          Time is up. Your draft is still editable.
        </p>
      ) : (
        <Button
          label={running ? "Pause" : paused ? "Resume" : "Start"}
          variant="secondary"
          className="min-w-24"
          onClick={() => {
            const now = Date.now();
            setNow(now);
            dispatch({ type: running ? "pause" : "run", now });
          }}
        />
      )}
    </section>
  );
}

function Reference({ challenge }: Props) {
  const [section, setSection] = useState("Brief");
  return (
    <section aria-label="Challenge reference" className="text-[var(--arena-text-secondary)]">
      <div role="group" aria-label="Show reference" className="mb-4 flex gap-2 border-b border-[var(--arena-border-strong)]">
        {["Brief", "Rubric"].map(label => (
          <button
            key={label}
            type="button"
            aria-pressed={section === label}
            className="min-h-11 flex-1 cursor-pointer border-b-2 border-transparent font-semibold hover:text-[var(--arena-accent-primary-hover)] aria-pressed:border-[var(--arena-accent-primary)] aria-pressed:text-[var(--arena-accent-primary)]"
            onClick={() => setSection(label)}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "Brief" ? (
        <div key="Brief" className="arena-reveal space-y-3 pb-4 leading-relaxed">
          <p>{challenge.brief}</p>
          <h3 className="font-semibold">Expected output</h3>
          <ul className="list-disc space-y-2 pl-5">
            {challenge.expectedOutput.map(item => <li key={item}>{item}</li>)}
          </ul>
          <h3 className="font-semibold">Constraints</h3>
          <ul className="list-disc space-y-2 pl-5">
            {challenge.constraints.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ) : (
        <div key="Rubric" className="arena-reveal">
          <p className="text-sm">{challenge.rubricNote}</p>
          {challenge.rubric.map(item => (
            <section key={item.id} className="mt-4">
              <h3 className="flex justify-between gap-2 font-semibold text-[var(--arena-text-primary)]">
                {item.title}<span className="tabular-nums">{item.weight}%</span>
              </h3>
              <p>{item.description}</p>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

function Editor({ challenge }: Props) {
  const { state, dispatch, saved } = useSession();
  const [touched, setTouched] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const preview = useRef<HTMLHeadingElement>(null);
  const previousPhase = useRef(state.phase);
  useEffect(() => {
    if (state.phase === "war_room") preview.current?.focus();
    if (previousPhase.current === "war_room") form.current?.querySelector("textarea")?.focus();
    previousPhase.current = state.phase;
  }, [state.phase]);
  const error = draftError(state.draft);
  const words = state.draft.match(/\S+/g)?.length ?? 0;
  const cancel = () => dispatch({ type: "edit" });

  if (state.phase === "war_room") {
    return (
      <section className="space-y-4">
        <h2 ref={preview} tabIndex={-1} className="text-xl font-semibold">Submission preview</h2>
        <p>The timer has stopped. AI questions are unavailable in this preview. Your response stayed in this browser.</p>
        <p className="whitespace-pre-wrap wrap-anywhere">{state.draft}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button label="Return to draft" variant="secondary" onClick={cancel} />
          <Link
            href="/arena"
            className="arena-nav-link inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 hover:text-[var(--arena-accent-primary-hover)]"
          >
            Try a War Room challenge
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={event => {
        event.preventDefault();
        setTouched(true);
        if (error) form.current?.querySelector("textarea")?.focus();
        else dispatch({ type: "review" });
      }}
    >
      <div className="arena-field" onBlur={() => setTouched(true)}>
        <Textarea
          label="Your response"
          description="Use public or fictional details only. Leave out personal information and secrets."
          isRequired
          rows={11}
          containerClassName="[&_textarea]:text-base [&_textarea]:leading-relaxed"
          value={state.draft}
          error={touched || state.draft.length > MAX_CHARACTERS
            ? (state.draft.trim() ? error : "Write your response to continue.") : undefined}
          onChange={draft => dispatch({ type: "write", draft })}
        />
      </div>
      <p className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm tabular-nums text-[var(--arena-text-secondary)]">
        <span>{words} {words === 1 ? "word" : "words"}</span>
        <span>{state.draft.length} / {MAX_CHARACTERS} characters</span>
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--arena-border-subtle)] pt-4">
        <p role="status" className="w-full text-sm text-[var(--arena-text-secondary)] sm:w-auto">
          {saved === null ? "Restoring draft…" : saved ? "Draft autosaved in this browser only" : "Draft in memory only"}
        </p>
        <Button type="submit" label={challenge.serverChallenge ? "Enter War Room" : "Preview submission"} />
      </div>
      <Dialog isOpen={state.phase === "submitting"} onOpenChange={open => { if (!open) cancel(); }}
        title={challenge.serverChallenge ? "Enter War Room?" : "Preview submission?"}>
        {challenge.serverChallenge ? (
          <p>Confirm to stop the timer and send your submission and answers to the practice server. Live mode also shares them with the AI provider. Use public or fictional details only.</p>
        ) : (
          <p>Confirm to stop the timer and preview your submission. This sprint stays in your browser.</p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button label="Keep editing" variant="secondary" onClick={cancel} />
          <Button label="Confirm entry" onClick={() => dispatch({ type: "confirm", now: Date.now() })} />
        </div>
      </Dialog>
    </form>
  );
}

function WorkspaceBody({ challenge }: Props) {
  const { state, dispatch } = useSession();
  const [open, setOpen] = useState(false);
  const source = getProvenanceMeta(challenge.provenance);
  const title = useRef<HTMLHeadingElement>(null);
  const previous = useRef(state.phase);
  useEffect(() => {
    if (previous.current === "verdict") title.current?.focus();
    previous.current = state.phase;
  }, [state.phase]);

  if (state.phase === "verdict" && challenge.serverChallenge) {
    return <VerdictView challenge={challenge.serverChallenge} response={state.response} turns={state.turns}
      onRetry={() => dispatch({ type: "improve", minutes: challenge.durationMinutes })} />;
  }

  if (state.phase === "war_room" && challenge.serverChallenge) {
    return <WarRoom challenge={challenge.serverChallenge} submission={state.draft}
      onVerdict={(response, turns) => dispatch({ type: "verdict", response, turns })}
      onExit={() => dispatch({ type: "edit" })} />;
  }

  return (
    <article className="space-y-4 sm:space-y-6">
      <nav aria-label="Sprint navigation" className="flex flex-wrap items-center justify-between gap-2">
        <Link className="arena-nav-link inline-flex min-h-11 items-center rounded-sm text-sm text-[var(--arena-accent-primary)] underline underline-offset-4 hover:text-[var(--arena-accent-primary-hover)]" href={`/arena/${challenge.id}`}>
          Back to challenge
        </Link>
        <div className="lg:hidden">
          <Button label="Brief & Rubric" variant="secondary" onClick={() => setOpen(true)} />
        </div>
      </nav>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 ref={title} tabIndex={-1} className="text-3xl font-semibold tracking-tight sm:text-[2.5rem]">Solo Sprint</h1>
          <p className="font-medium">{challenge.title}</p>
          <Badge label={source.label} tone={source.tone} />
        </div>
        {state.phase !== "war_room" && <Countdown challenge={challenge} />}
      </header>
      <Drawer label="Brief & Rubric" isOpen={open} onOpenChange={setOpen} padding={5}>
        <header
          className="arena-glass arena-glass-text sticky top-0 z-10 mb-3 flex justify-end p-2"
          data-refract="1"
          data-refract-bezel-width="0.07"
          data-refract-bezel-depth="0.055"
          data-refract-aberration="0.18"
          data-refract-blur="14"
        >
          <Button label="Close reference" variant="secondary" onClick={() => setOpen(false)} />
        </header>
        <Reference challenge={challenge} />
      </Drawer>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0 p-4 sm:p-6"><Editor challenge={challenge} /></Card>
        <aside className="hidden lg:sticky lg:top-6 lg:block">
          <Card variant="subtle">
            <div className="max-h-[calc(100dvh-3rem)] overflow-y-auto p-5">
              <Reference challenge={challenge} />
            </div>
          </Card>
        </aside>
      </div>
    </article>
  );
}

export function SprintWorkspace({ challenge }: Props) {
  return (
    <SprintSession challenge={challenge}>
      <WorkspaceBody challenge={challenge} />
    </SprintSession>
  );
}
