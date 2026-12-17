import type { Challenge, FinalVerdict, JudgeQuestion, WarRoomTurn } from "../types/arena";

export const CONTRACT_VERSION = "1" as const;
export const LIMITS = {
  id: 64,
  submission: 16_000,
  answer: 4_000,
  question: 1_000,
  rationale: 2_000,
  quote: 1_000,
  bodyBytes: 128 * 1024,
  criteria: 10,
} as const;

/** Four bounded questions: three perspectives and one answer-dependent follow-up. */
export const TURN_PERSONAS = ["investor", "investor", "skeptic", "technical_judge"] as const;
export const PRACTICE_NOTICE = "AI-assisted practice, not an official contest result." as const;

export type ChallengesResponse = { challenges: Challenge[] };
export type ChallengeResponse = { challenge: Challenge };

/** Both POSTs accept answered turns only; never send a pending question as an answered turn. */
export interface QuestionRequest {
  sessionId: string;
  challengeId: string;
  submission: string;
  turns: WarRoomTurn[];
}
export type VerdictRequest = QuestionRequest;
export type AiMode = "live" | "mock"; // Response mode comes from server configuration.
export interface QuestionResponse {
  sessionId: string;
  challengeId: string;
  mode: AiMode;
  question: JudgeQuestion;
}
export interface VerdictResponse {
  sessionId: string;
  challengeId: string;
  mode: AiMode;
  verdict: FinalVerdict;
}

/** Planned HTTP mapping; no handlers are implemented by BE-01. */
export const ERROR_STATUS = {
  INVALID_JSON: 400,
  VALIDATION_ERROR: 400,
  CHALLENGE_NOT_FOUND: 404,
  INVALID_SESSION_STATE: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  AI_OUTPUT_INVALID: 502,
  AI_UNAVAILABLE: 503,
  AI_TIMEOUT: 504,
  INTERNAL_ERROR: 500,
} as const;
export type ApiErrorCode = keyof typeof ERROR_STATUS;
export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string; // Safe public text. Never echo payloads or provider errors.
    issues?: { path: string; message: string }[];
    retryAfterSeconds?: number;
  };
};

/** Type-level endpoint map. GET requests have no body and accept no query parameters in v1. */
export interface ArenaApi {
  "GET /api/challenges": { request: undefined; response: ChallengesResponse };
  "GET /api/challenges/[id]": { request: { id: string }; response: ChallengeResponse };
  "POST /api/arena/question": { request: QuestionRequest; response: QuestionResponse };
  "POST /api/arena/verdict": { request: VerdictRequest; response: VerdictResponse };
}
