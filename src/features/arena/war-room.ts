import { LIMITS, TURN_PERSONAS, type AiMode, type QuestionRequest, type QuestionResponse } from "@/contracts/arena-api";
import { validateQuestionResponse } from "@/contracts/arena-validation";
import type { Challenge, JudgeQuestion, WarRoomTurn } from "@/types/arena";

type Room = {
  status: "loading" | "answering" | "failed" | "ready";
  mode?: AiMode;
  pending?: JudgeQuestion;
  turns: WarRoomTurn[];
  draft: string;
  error?: string;
};

export const initialRoom: Room = { status: "loading", turns: [], draft: "" };

export function validAnswer(text: string) {
  return text.trim().length > 0 && text.length <= LIMITS.answer;
}

// The pending pair is provisional until the request succeeds.
export function answered(room: Room) {
  return room.pending
    ? [...room.turns, { question: room.pending, answer: room.draft }]
    : room.turns;
}

type Action =
  | { type: "write"; value: string }
  | { type: "send" }
  | { type: "received"; data: QuestionResponse }
  | { type: "failed"; message: string };

export function roomReducer(room: Room, action: Action): Room {
  if (room.status === "ready") return room;
  if (room.status === "loading") {
    if (action.type === "failed") return { ...room, status: "failed", error: action.message };
    if (action.type === "received") {
      return {
        status: "answering", mode: action.data.mode, pending: action.data.question,
        turns: answered(room), draft: "",
      };
    }
    return room;
  }
  if (action.type === "write" && room.pending) {
    return { ...room, status: "answering", draft: action.value, error: undefined };
  }
  if (action.type !== "send" || (room.pending && !validAnswer(room.draft))) return room;
  if (room.pending?.turn === TURN_PERSONAS.length) {
    return { status: "ready", mode: room.mode, turns: answered(room), draft: "" };
  }
  return { ...room, status: "loading", error: undefined };
}

const failures: Record<number, string> = {
  400: "The server rejected this submission or transcript. Check your text and try again.",
  404: "The question service is unavailable for this challenge. Check that the backend is running with the Campus Room Booking Pilot.",
  409: "The server could not continue this session. Try again or return to your draft.",
  413: "This session is too long. Shorten your response before trying again.",
  429: "Too many requests. Wait a moment before retrying.",
  502: "The panel returned an invalid question. Retry to request another.",
  503: "The AI service is unavailable. Try again shortly.",
  504: "The panel took too long to respond. Try again.",
};

export async function requestQuestion(
  request: QuestionRequest,
  challenge: Challenge,
  signal: AbortSignal,
  mode?: AiMode,
): Promise<Action> {
  const fail = (message: string): Action => ({ type: "failed", message });
  try {
    const response = await fetch("/api/arena/question", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request), signal, cache: "no-store",
    });
    if (!response.ok) return fail(failures[response.status] ?? failures[503]);
    const checked = validateQuestionResponse(await response.json(), request, [challenge]);
    if (!checked.ok) return fail(failures[502]);
    if (mode && checked.value.mode !== mode) {
      return fail("The AI mode changed. Return to your draft to start a new session.");
    }
    return { type: "received", data: checked.value };
  } catch (error) {
    if (signal.aborted) return fail(failures[504]);
    return fail(error instanceof SyntaxError ? failures[502] : "Connection interrupted. Check your network and retry.");
  }
}
