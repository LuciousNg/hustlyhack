import "server-only";

import { createAiProvider } from "@/lib/ai";
import type { SessionState } from "@/types/arena";
import { evaluateSession } from "./engine";

/** `state` is server context, separate from the BE-01 request body. */
export function evaluatePracticeSession(input: unknown, state: SessionState, requestId?: string) {
  return evaluateSession(input, state, (mockDraft) => {
    if (process.env.AI_MODE === "mock") return createAiProvider({ mock: { output: mockDraft() } });
    return createAiProvider();
  }, requestId);
}
