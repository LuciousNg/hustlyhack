import type { VerdictResponse } from "@/contracts/arena-api";
import type { WarRoomTurn } from "@/types/arena";

export const MAX_CHARACTERS = 6000;

export function draftError(draft: string) {
  if (!draft.trim()) return "Write your response before entering the War Room.";
  if (draft.length > MAX_CHARACTERS) {
    return `Remove ${draft.length - MAX_CHARACTERS} characters to continue.`;
  }
}

type Phase = "browsing" | "briefing" | "sprinting" | "submitting" | "war_room";

export interface SprintDraft {
  draft: string;
  remainingMs: number;
  deadline: number | null;
}

export type Session = SprintDraft & (
  | { phase: Phase }
  | { phase: "verdict"; response: VerdictResponse; turns: WarRoomTurn[] }
  | { phase: "error"; message: string; recoverTo: Phase }
);

type Action =
  | { type: "brief" | "review" | "edit" | "recover" }
  | { type: "verdict"; response: VerdictResponse; turns: WarRoomTurn[] }
  | { type: "improve"; minutes: number }
  | { type: "sprint"; saved?: SprintDraft }
  | { type: "write"; draft: string }
  | { type: "run" | "pause" | "confirm"; now: number }
  | { type: "fail"; message: string };

export function initialSession(minutes: number): Session {
  return { phase: "browsing", draft: "", remainingMs: minutes * 60000, deadline: null };
}

export function timeLeft(clock: SprintDraft, now: number) {
  return clock.deadline === null
    ? clock.remainingMs
    : Math.max(0, Math.min(clock.remainingMs, clock.deadline - now));
}

// Only restore draft fields. A reload never confirms a submission.
export function parseDraft(raw: string, duration: number, now: number): SprintDraft {
  const { draft, remainingMs, deadline } = JSON.parse(raw);
  if (
    typeof draft !== "string" ||
    !Number.isSafeInteger(remainingMs) || remainingMs < 0 || remainingMs > duration ||
    (deadline !== null && (!Number.isSafeInteger(deadline) || deadline < 0 || deadline > now + remainingMs))
  ) throw new Error("Invalid saved sprint");
  return { draft, remainingMs, deadline };
}

export function sessionReducer(state: Session, action: Action): Session {
  if (state.phase === "verdict") {
    if (action.type !== "improve") return state;
    return { ...initialSession(action.minutes), phase: "sprinting", draft: state.draft };
  }
  if (state.phase === "error") {
    if (action.type !== "recover") return state;
    const { draft, remainingMs, deadline, recoverTo } = state;
    return { draft, remainingMs, deadline, phase: recoverTo };
  }
  switch (action.type) {
    case "brief":
      if (state.phase === "browsing") return { ...state, phase: "briefing" };
      break;
    case "sprint":
      if (state.phase === "briefing") return { ...state, ...action.saved, phase: "sprinting" };
      break;
    case "write":
      if (state.phase === "sprinting") return { ...state, draft: action.draft };
      break;
    case "run":
      if (state.phase === "sprinting" && state.deadline === null && state.remainingMs > 0) {
        return { ...state, deadline: action.now + state.remainingMs };
      }
      break;
    case "pause":
      if (state.phase === "sprinting" && state.deadline !== null) {
        return { ...state, remainingMs: timeLeft(state, action.now), deadline: null };
      }
      break;
    case "review":
      if (state.phase === "sprinting" && !draftError(state.draft)) {
        return { ...state, phase: "submitting" };
      }
      break;
    case "edit":
      if (state.phase === "submitting" || state.phase === "war_room") {
        return { ...state, phase: "sprinting" };
      }
      break;
    case "confirm":
      if (state.phase === "submitting") {
        return { ...state, phase: "war_room", remainingMs: timeLeft(state, action.now), deadline: null };
      }
      break;
    case "verdict":
      if (state.phase === "war_room") {
        return { ...state, phase: "verdict", response: action.response, turns: action.turns };
      }
      break;
    case "fail":
      return { ...state, phase: "error", recoverTo: state.phase, message: action.message };
  }
  return state;
}
