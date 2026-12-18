import { ERROR_STATUS, type ApiErrorCode, type AiMode, type VerdictRequest, type VerdictResponse } from "@/contracts/arena-api";
import { retryAfterDeadline } from "./retry-after";
import { validateApiErrorResponse, validateVerdictRequest, validateVerdictResponse } from "@/contracts/arena-validation";
import type { Challenge } from "@/types/arena";

export type VerdictFailure = { ok: false; message: string; retryAt?: number };
type Result = { ok: true; value: VerdictResponse } | VerdictFailure;

const invalid = "The scorecard could not be verified against your rubric and transcript.";
const timeout = "The evaluation took too long. Try again in a moment.";

const messages: Record<ApiErrorCode, string> = {
  INVALID_JSON: "The service could not read the evaluation request.",
  VALIDATION_ERROR: "The service could not validate the submission or transcript.",
  CHALLENGE_NOT_FOUND: "The challenge is no longer available in the catalog.",
  INVALID_SESSION_STATE: "The service requires four completed answers for evaluation.",
  PAYLOAD_TOO_LARGE: "The transcript exceeds the evaluation request size limit.",
  UNSUPPORTED_MEDIA_TYPE: "The service could not accept the JSON evaluation request.",
  RATE_LIMITED: "Request limit reached. Please wait before retrying.",
  INTERNAL_ERROR: "The practice server could not complete the evaluation.",
  AI_OUTPUT_INVALID: invalid,
  AI_UNAVAILABLE: "The evaluation service is temporarily unavailable.",
  AI_TIMEOUT: timeout,
};

export async function requestVerdict(
  request: VerdictRequest,
  challenge: Challenge,
  mode: AiMode,
  signal: AbortSignal,
): Promise<Result> {
  let requestId: string | null = null;
  let retryAt: number | undefined;
  const fail = (message: string): VerdictFailure => ({
    ok: false, retryAt, message: requestId ? `${message} Request ID: ${requestId}` : message,
  });
  const checked = validateVerdictRequest(request, [challenge]);
  if (!checked.ok) return fail("The transcript is incomplete or invalid. Return to your draft to start again.");

  try {
    const response = await fetch("/api/arena/verdict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(checked.value),
      cache: "no-store",
      signal,
    });
    requestId = response.headers.get("X-Request-ID")?.slice(0, 128) ?? null;
    retryAt = retryAfterDeadline(response);
    if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail(`The service returned a non-JSON response (HTTP ${response.status}). Please try again.`);
    }
    const body: unknown = await response.json();
    signal.throwIfAborted();
    if (response.status !== 200) {
      const error = validateApiErrorResponse(body);
      if (!error.ok || ERROR_STATUS[error.value.error.code] !== response.status)
        return fail(`Unexpected evaluation response (HTTP ${response.status}). Please try again.`);
      const { code, retryAfterSeconds } = error.value.error;
      if (retryAfterSeconds) retryAt = Math.max(retryAt ?? 0, Date.now() + retryAfterSeconds * 1000);
      return fail(messages[code]);
    }
    const result = validateVerdictResponse(body, checked.value, [challenge]);
    if (!result.ok) return fail(invalid);
    if (result.value.mode !== mode) return fail("The AI mode changed. Return to your draft to start again.");
    return result;
  } catch (error) {
    if (signal.aborted) return fail(signal.reason?.name === "TimeoutError" ? timeout : "Evaluation request cancelled.");
    return fail(error instanceof SyntaxError ? invalid : "Connection interrupted. Check your network and try again.");
  }
}
