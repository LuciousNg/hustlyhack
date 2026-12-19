"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/ui";
import { requestChallenges } from "./challenge-request";
import { ChallengeCatalog } from "./challenge-catalog";
import { ChallengeDetailView } from "./challenge-detail-view";

export function ChallengeResource({ id }: { id?: string }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof requestChallenges>>>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void requestChallenges(id, controller.signal).then(next => {
      if (!controller.signal.aborted) setResult(next);
    });
    return () => controller.abort();
  }, [id, attempt]);

  function reload() {
    setResult(undefined);
    setAttempt(value => value + 1);
  }
  if (!result) return <LoadingState label={id === undefined ? "Loading catalog" : "Loading challenge"} />;
  if (result.kind === "error") return (
    <div className="space-y-4">
      <ErrorState title={result.title} message={result.message} onRetry={reload} />
      {id !== undefined && <Link className="arena-nav-link inline-flex min-h-11 items-center underline" href="/arena">Return to Arena catalog</Link>}
    </div>
  );
  if (result.kind === "detail") return <ChallengeDetailView challenge={result.challenge} />;
  return <ChallengeCatalog challenges={result.challenges} onReload={reload} />;
}
