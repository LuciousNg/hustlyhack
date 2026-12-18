import { LIMITS, type VerdictResponse } from "@/contracts/arena-api";
import { validatePracticeSession, validateSessionTransition } from "@/contracts/arena-validation";
import type { JudgeQuestion, PracticeSession, WarRoomTurn } from "@/types/arena";
import type { ChallengeDetail } from "./types";

export function draftError(draft: string) {
  if (draft.length > LIMITS.submission) return `Remove ${draft.length - LIMITS.submission} UTF-16 units to continue.`;
  if (!draft.trim()) return "Write your response before entering the War Room.";
}

function checked(challenge: ChallengeDetail, next: PracticeSession, before?: PracticeSession) {
  // Local preview prompts do not have a server rubric and never enter examination.
  const canonical = challenge.serverChallenge;
  if (!canonical) return next;
  const result = before && before.state !== next.state
    ? validateSessionTransition(before, next, [canonical])
    : validatePracticeSession(next, [canonical]);
  if (!result.ok) throw new Error("Invalid practice session update.");
  return result.value;
}

export function startSprint(challenge: ChallengeDetail, draft = "", now = Date.now()) {
  if (draft.length > LIMITS.submission) throw new Error("Saved draft exceeds the submission limit.");
  const ready = checked(challenge, {
    id: crypto.randomUUID().toLowerCase(), challengeId: challenge.id, state: "ready",
    startedAt: null, expiresAt: null, submission: null, turns: [], pendingQuestion: null, verdict: null,
  });
  return checked(challenge, {
    ...ready, state: "sprinting", submission: draft, startedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + challenge.durationMinutes * 60_000).toISOString(),
  }, ready);
}

export function restoreSprint(challenge: ChallengeDetail, raw: string | null, now = Date.now()) {
  if (raw === null) return startSprint(challenge, "", now);
  const data = JSON.parse(raw);
  if (data && "draft" in data) {
    // Draft-only copies include legacy v1 saves and text retained after submission.
    const { draft, remainingMs, deadline } = data;
    const duration = challenge.durationMinutes * 60_000;
    if (typeof draft !== "string" || !Number.isSafeInteger(remainingMs) || remainingMs < 0 || remainingMs > duration ||
      (deadline !== null && (!Number.isSafeInteger(deadline) || deadline < 0 || deadline > now + remainingMs))) {
      throw new Error("Invalid saved draft.");
    }
    return startSprint(challenge, draft, (deadline ?? now + remainingMs) - duration);
  }
  const canonical = challenge.serverChallenge;
  const result = canonical && validatePracticeSession(data, [canonical]);
  if (!result?.ok || result.value.state !== "sprinting") throw new Error("Invalid saved sprint.");
  return result.value;
}

export type SessionAction =
  | { type: "write"; draft: string }
  | { type: "submit" | "examine" }
  | { type: "progress"; turns: WarRoomTurn[]; pending: JudgeQuestion | null }
  | { type: "complete"; response: VerdictResponse };

export function updateSession(challenge: ChallengeDetail, current: PracticeSession, action: SessionAction) {
  switch (action.type) {
    case "write":
      if (current.state === "sprinting" && action.draft.length <= LIMITS.submission)
        return checked(challenge, { ...current, submission: action.draft }, current);
      break;
    case "submit":
      if (current.state === "sprinting" && !draftError(current.submission ?? ""))
        return checked(challenge, { ...current, state: "submitted" }, current);
      break;
    case "examine":
      if (challenge.serverChallenge && current.state === "submitted")
        return checked(challenge, { ...current, state: "examining" }, current);
      break;
    case "progress":
      if (current.state === "examining") {
        // The room reducer retains the existing question/turn objects when appending an answer.
        const { turns, pending } = action;
        const added = turns.length - current.turns.length;
        if (added < 0 || added > 1 || current.turns.some((turn, index) => turn !== turns[index]) ||
            (added && turns.at(-1)?.question !== current.pendingQuestion) ||
            (!added && current.pendingQuestion && pending !== current.pendingQuestion)) return current;
        return checked(challenge, { ...current, turns, pendingQuestion: pending }, current);
      }
      break;
    case "complete":
      if (current.state === "examining" && action.response.sessionId === current.id &&
          action.response.challengeId === current.challengeId)
        return checked(challenge, { ...current, state: "completed", verdict: action.response.verdict }, current);
      break;
  }
  return current;
}
