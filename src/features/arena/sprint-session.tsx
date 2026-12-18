"use client";

import { createContext, useContext, useEffect, useReducer, useState } from "react";
import type { Dispatch, ReactNode } from "react";
import { initialSession, parseDraft, sessionReducer, type Session } from "./session";
import type { ChallengeDetail } from "./types";
import { Button } from "@/components/ui";

const SessionContext = createContext<{
  state: Session;
  dispatch: Dispatch<Parameters<typeof sessionReducer>[1]>;
  saved: boolean | null;
} | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Missing SprintSession");
  return session;
}

export function SprintSession({ challenge, children }: {
  challenge: ChallengeDetail;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(sessionReducer, challenge.durationMinutes, initialSession);
  const [saved, setSaved] = useState<boolean | null>(null);
  const key = `shadow-arena:sprint:v1:${challenge.id}`;
  const duration = challenge.durationMinutes * 60000;

  useEffect(() => {
    dispatch({ type: "brief" });
    try {
      const raw = localStorage.getItem(key);
      const saved = raw === null ? undefined : parseDraft(raw, duration, Date.now());
      dispatch({ type: "sprint", saved });
    } catch {
      dispatch({ type: "fail", message: "This browser couldn’t restore your draft. Continuing with a new draft may replace the saved copy." });
    }
  }, [key, duration]);

  const { draft, remainingMs, deadline } = state;
  const ready = state.phase !== "browsing" && state.phase !== "briefing" && state.phase !== "error";
  const [attempt, retry] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!ready) return;
    queueMicrotask(() => {
      try {
        localStorage.setItem(key, JSON.stringify({ draft, remainingMs, deadline }));
        setSaved(true);
      } catch {
        setSaved(false);
      }
    });
  }, [key, ready, draft, remainingMs, deadline, attempt]);

  if (state.phase === "error") {
    return (
      <section className="space-y-4">
        <p role="alert">{state.message}</p>
        <Button label="Continue with new draft" onClick={() => {
          dispatch({ type: "recover" });
          dispatch({ type: "sprint" });
        }} />
      </section>
    );
  }
  return (
    <SessionContext.Provider value={{ state, dispatch, saved }}>
      {saved === false && (
        <section role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-[var(--arena-status-warning-fg)]">
          Autosave unavailable. Copy your draft before leaving.
          <Button label="Retry save" variant="secondary" onClick={retry} />
        </section>
      )}
      <div aria-busy={!ready || saved === null} inert={!ready || saved === null}>
        {children}
      </div>
    </SessionContext.Provider>
  );
}
