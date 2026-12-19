"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "@astryxdesign/core/Drawer";
import { Badge, Button, Card, Dialog, Textarea } from "@/components/ui";
import { getProvenanceMeta } from "./challenges";
import { LIMITS } from "@/contracts/arena-api";
import { draftError } from "./session";
import { SprintSession, useSession } from "./sprint-session";
import { WarRoom } from "./war-room-view";
import { VerdictView } from "./verdict-view";
import type { ChallengeDetail } from "./types";

type Props = { challenge: ChallengeDetail };

function Countdown({ challenge }: Props) {
  const { state: { session } } = useSession();
  const [now, setNow] = useState(0);
  const duration = challenge.durationMinutes * 60_000;
  const deadline = session?.expiresAt ? Date.parse(session.expiresAt) : null;
  const seconds = Math.ceil((deadline === null ? duration : Math.max(0, Math.min(duration, deadline - now))) / 1000);
  const expired = seconds === 0;

  useEffect(() => {
    if (deadline === null || expired) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 250);
    queueMicrotask(tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline, expired]);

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
          {expired ? "Time’s up" : "Time left"}
        </p>
        <p role="timer" className="font-mono text-3xl font-semibold tabular-nums">
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
        </p>
      </div>
      {expired ? (
        <p role="alert" className="max-w-48 text-sm text-[var(--arena-status-warning-fg)]">
          Time is up. Your draft is still editable.
        </p>
      ) : null}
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
  const { state: { session }, dispatch, saved, restart } = useSession();
  const draft = session?.submission ?? "";
  const [reviewing, setReviewing] = useState(false);
  const [touched, setTouched] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const preview = useRef<HTMLHeadingElement>(null);
  const previousPhase = useRef(session?.state);
  useEffect(() => {
    if (session?.state === "submitted") preview.current?.focus();
    if (previousPhase.current === "submitted") form.current?.querySelector("textarea")?.focus();
    previousPhase.current = session?.state;
  }, [session?.state]);
  const error = draftError(draft);
  const words = draft.match(/\S+/g)?.length ?? 0;
  const cancel = () => setReviewing(false);

  if (session?.state === "submitted") {
    return (
      <section className="space-y-4">
        <h2 ref={preview} tabIndex={-1} className="text-xl font-semibold">Submission preview</h2>
        <p>The timer has stopped. AI questions are unavailable in this preview. Your response stayed in this browser.</p>
        <p className="whitespace-pre-wrap wrap-anywhere">{draft}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button label="Return to draft" variant="secondary" onClick={restart} />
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
        else setReviewing(true);
      }}
    >
      <div className="arena-field" onBlur={() => setTouched(true)}>
        <Textarea
          label="Your response"
          description="Use public or fictional details only. Leave out personal information and secrets."
          maxLength={LIMITS.submission}
          isRequired
          rows={11}
          containerClassName="[&_textarea]:text-base [&_textarea]:leading-relaxed"
          value={draft}
          error={touched || draft.length > LIMITS.submission
            ? (draft.trim() ? error : "Write your response to continue.") : undefined}
          onChange={draft => dispatch({ type: "write", draft })}
        />
      </div>
      <p className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm tabular-nums text-[var(--arena-text-secondary)]">
        <span>{words} {words === 1 ? "word" : "words"}</span>
        <span>{draft.length} / {LIMITS.submission} UTF-16 units</span>
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--arena-border-subtle)] pt-4">
        <p role="status" className="w-full text-sm text-[var(--arena-text-secondary)] sm:w-auto">
          {saved === null ? "Restoring draft…" : saved ? "Draft autosaved in this browser only" : "Draft in memory only"}
        </p>
        <Button type="submit" label={challenge.serverChallenge ? "Enter War Room" : "Preview submission"} />
      </div>
      <Dialog isOpen={reviewing} onOpenChange={open => { if (!open) cancel(); }}
        title={challenge.serverChallenge ? "Enter War Room?" : "Preview submission?"}>
        {challenge.serverChallenge ? (
          <p>Confirm to stop the timer and send your submission and answers to the practice server. Live mode also shares them with the AI provider. Use public or fictional details only.</p>
        ) : (
          <p>Confirm to stop the timer and preview your submission. This sprint stays in your browser.</p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button label="Keep editing" variant="secondary" onClick={cancel} />
          <Button label="Confirm entry" onClick={() => {
            setReviewing(false);
            dispatch({ type: "submit" });
            if (challenge.serverChallenge) dispatch({ type: "examine" });
          }} />
        </div>
      </Dialog>
    </form>
  );
}

function WorkspaceBody({ challenge }: Props) {
  const { state: { session, response }, dispatch, restart } = useSession();
  const [open, setOpen] = useState(false);
  const source = getProvenanceMeta(challenge.provenance);
  const title = useRef<HTMLHeadingElement>(null);
  const previous = useRef(session?.state);
  useEffect(() => {
    if (previous.current === "completed") title.current?.focus();
    previous.current = session?.state;
  }, [session?.state]);

  if (session?.state === "completed" && challenge.serverChallenge && response && session.submission !== null) {
    return <VerdictView challenge={challenge.serverChallenge} response={response} submission={session.submission} turns={session.turns}
      onRetry={restart} />;
  }

  if (session?.state === "examining" && challenge.serverChallenge && session.submission !== null) {
    return <WarRoom challenge={challenge.serverChallenge} submission={session.submission} sessionId={session.id}
      onProgress={dispatch} onVerdict={response => dispatch({ type: "complete", response })}
      onExit={restart} />;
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
        {session?.state !== "submitted" && <Countdown challenge={challenge} />}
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
