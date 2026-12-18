import { ERROR_STATUS, LIMITS, TURN_PERSONAS, type AiMode, type ApiErrorCode, type QuestionRequest, type QuestionResponse } from "@/contracts/arena-api";
import { validateApiErrorResponse, validateQuestionRequest, validateQuestionResponse } from "@/contracts/arena-validation";
import type { Challenge, JudgeQuestion, WarRoomTurn } from "@/types/arena";

type Failure = { type: "failed"; message: string; retryAt?: number; code?: ApiErrorCode };
type Room = {
  status: "loading" | "answering" | "failed" | "ready";
  mode?: AiMode;
  pending?: JudgeQuestion;
  turns: WarRoomTurn[];
  draft: string;
  error?: Failure;
};

export const initialRoom: Room = { status: "loading", turns: [], draft: "" };

export function validAnswer(text: string) {
  return text.trim().length > 0 && text.length <= LIMITS.answer;
}

type Result = { type: "received"; data: QuestionResponse } | Failure;
type Action = { type: "write"; value: string } | { type: "send" } | Result;

export function roomReducer(room: Room, action: Action): Room {
  switch (action.type) {
    case "write":
      return room.status === "answering" ? { ...room, draft: action.value } : room;
    case "send": {
      if (room.status === "failed") return { ...room, status: "loading", error: undefined };
      if (room.status !== "answering" || !room.pending || !validAnswer(room.draft)) return room;
      const turns = [...room.turns, { question: room.pending, answer: room.draft }];
      return { mode: room.mode, turns, draft: room.draft, status: turns.length === TURN_PERSONAS.length ? "ready" : "loading" };
    }
    case "failed":
      return room.status === "loading" ? { ...room, status: "failed", error: action } : room;
    case "received":
      return room.status === "loading" ? {
        status: "answering", mode: action.data.mode, pending: action.data.question, turns: room.turns, draft: "",
      } : room;
  }
}

const failures: Record<ApiErrorCode, string> = {
  INVALID_JSON: "The server could not read the question request.",
  VALIDATION_ERROR: "The server rejected the submission or transcript. Return to your draft to start a new session.",
  CHALLENGE_NOT_FOUND: "This challenge is no longer available. Choose another challenge from the catalog.",
  INVALID_SESSION_STATE: "The server could not continue this turn. Return to your draft to start a new session.",
  PAYLOAD_TOO_LARGE: "The transcript exceeds the request size limit. Start a new session with shorter text.",
  UNSUPPORTED_MEDIA_TYPE: "The service could not accept the JSON request. Report the issue if it persists.",
  RATE_LIMITED: "Too many requests. Please wait before retrying.",
  INTERNAL_ERROR: "The practice server encountered an error. Please try again.",
  AI_OUTPUT_INVALID: "The panel returned an invalid question. Retry to request another.",
  AI_UNAVAILABLE: "The AI service is unavailable. Please try again shortly.",
  AI_TIMEOUT: "The panel took too long to respond. Please try again.",
};

export async function requestQuestion(
  request: QuestionRequest,
  challenge: Challenge,
  signal: AbortSignal,
  mode?: AiMode,
): Promise<Result> {
  let requestId: string | null = null;
  let retryAt: number | undefined;
  const fail = (message: string, code?: ApiErrorCode): Failure => ({
    type: "failed", code, retryAt,
    message: requestId ? `${message} Request ID: ${requestId}` : message,
  });
  const valid = validateQuestionRequest(request, [challenge]);
  if (!valid.ok) return fail(failures[valid.code], valid.code);
  try {
    const response = await fetch("/api/arena/question", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(valid.value), signal, cache: "no-store",
    });
    requestId = response.headers.get("X-Request-ID")?.slice(0, 128) ?? null;
    const header = response.headers.get("Retry-After")?.trim();
    if ((response.status === 429 || response.status === 503) && header) {
      const until = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
      if (Number.isSafeInteger(until) && until > Date.now()) retryAt = until;
    }
    if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail(`The service returned a non-JSON response (HTTP ${response.status}). Please try again.`);
    }
    const body: unknown = await response.json();
    signal.throwIfAborted();
    if (response.status !== 200) {
      const checked = validateApiErrorResponse(body);
      if (!checked.ok || ERROR_STATUS[checked.value.error.code] !== response.status)
        return fail(`Unexpected error response (HTTP ${response.status}). Please try again.`);
      const { code, retryAfterSeconds } = checked.value.error;
      if (retryAfterSeconds) retryAt = Math.max(retryAt ?? 0, Date.now() + retryAfterSeconds * 1000);
      return fail(failures[code], code);
    }
    const checked = validateQuestionResponse(body, request, [challenge]);
    if (!checked.ok) return fail(failures.AI_OUTPUT_INVALID);
    if (mode && checked.value.mode !== mode) return fail("The AI mode changed. Return to your draft to start a new session.");
    return { type: "received", data: checked.value };
  } catch (error) {
    if (signal.aborted) return fail(signal.reason?.name === "TimeoutError"
      ? failures.AI_TIMEOUT : "Stopped waiting for the question. You can retry this turn.");
    return fail(error instanceof SyntaxError ? "The service returned unreadable JSON. Please try again."
      : "Connection interrupted. Check your network and retry.");
  }
}
