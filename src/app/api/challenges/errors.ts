import { ERROR_STATUS, type ApiErrorResponse } from "@/contracts/arena-api";

export function challengeError(code: keyof typeof messages, message = messages[code]) {
  return Response.json({ error: { code, message } } satisfies ApiErrorResponse, { status: ERROR_STATUS[code] });
}

const messages = {
  VALIDATION_ERROR: "Query parameters are not supported.",
  CHALLENGE_NOT_FOUND: "Challenge not found.",
  INTERNAL_ERROR: "Challenge data is temporarily unavailable.",
};
