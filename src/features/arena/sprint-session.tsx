"use client";

import { createContext, useContext, useEffect, useReducer, useState } from "react";
import type { Dispatch, ReactNode } from "react";
import type { PracticeSession } from "@/types/arena";
import type { VerdictResponse } from "@/contracts/arena-api";
import { restoreSprint, startSprint, updateSession, type SessionAction } from "./session";
import type { ChallengeDetail } from "./types";
import { Button } from "@/components/ui";

type State = { session?: PracticeSession; response?: VerdictResponse; error?: string };
type Action = SessionAction | { type: "start"; session: PracticeSession } | { type: "restoreFailed" };
const SessionContext = createContext<{
  state: State;
  dispatch: Dispatch<Action>;
  saved: boolean | null;
  restart: () => void;
} | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Missing SprintSession");
  return session;
}

export function SprintSession({ challenge, children }: { challenge: ChallengeDetail; children: ReactNode }) {
  const [state, dispatch] = useReducer((previous: State, action: Action): State => {
    if (action.type === "start") return { session: action.session };
    if (action.type === "restoreFailed") return { error: "This browser couldn’t restore your draft." };
    if (!previous.session) return previous;
    try {
      const session = updateSession(challenge, previous.session, action);
      if (session === previous.session) return previous;
      return { session, response: action.type === "complete" ? action.response : undefined };
    } catch {
      return { ...previous, error: "This update could not be verified. Your previous session is still available." };
    }
  }, {});
  const [saved, setSaved] = useState<boolean | null>(null);
  const [attempt, retry] = useReducer((count: number) => count + 1, 0);
  const key = `shadow-arena:sprint:v1:${challenge.id}`;
  useEffect(() => {
    try {
      dispatch({ type: "start", session: restoreSprint(challenge, localStorage.getItem(key)) });
    } catch {
      dispatch({ type: "restoreFailed" });
    }
  }, [key, challenge]);

  const { session } = state;
  const editing = session?.state === "sprinting";
  const draft = session?.submission;
  const duration = challenge.durationMinutes * 60_000;
  const expiresAt = session?.expiresAt;
  // Persist only editable practice snapshots. After confirmation retain text for a fresh attempt.
  const snapshot = editing && challenge.serverChallenge ? session : undefined;
  useEffect(() => {
    if (typeof draft !== "string") return;
    try {
      localStorage.setItem(key, JSON.stringify(snapshot ?? {
        draft, remainingMs: duration, deadline: editing && expiresAt ? Date.parse(expiresAt) : null,
      }));
      queueMicrotask(() => setSaved(true));
    } catch {
      queueMicrotask(() => setSaved(false));
    }
  }, [key, draft, snapshot, duration, editing, expiresAt, attempt]);

  function restart() {
    dispatch({ type: "start", session: startSprint(challenge, draft ?? "") });
  }
  if (state.error) return (
    <section className="space-y-4">
      <p role="alert">{state.error}</p>
      <Button label="Continue with new draft" onClick={restart} />
    </section>
  );
  const loading = !session || saved === null;
  return (
    <SessionContext.Provider value={{ state, dispatch, saved, restart }}>
      {saved === false && (
        <section role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-[var(--arena-status-warning-fg)]">
          Autosave unavailable. Copy your draft before leaving.
          <Button label="Retry save" variant="secondary" onClick={retry} />
        </section>
      )}
      <div aria-busy={loading} inert={loading}>{children}</div>
    </SessionContext.Provider>
  );
}
