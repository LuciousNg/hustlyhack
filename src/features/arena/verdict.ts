import type { AiMode, VerdictRequest, VerdictResponse } from "@/contracts/arena-api";
import { validateVerdictRequest, validateVerdictResponse } from "@/contracts/arena-validation";
import type { Challenge } from "@/types/arena";

type Result = { ok: true; value: VerdictResponse } | { ok: false; message: string };

const invalid = "The scorecard could not be verified against your rubric and transcript.";
const timeout = "The evaluation took too long. Try again in a moment.";

export async function requestVerdict(
  request: VerdictRequest,
  challenge: Challenge,
  mode: AiMode,
  signal: AbortSignal,
): Promise<Result> {
  const fail = (message: string): Result => ({ ok: false, message });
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
    if (!response.ok) {
      switch (response.status) {
        case 429: {
          const wait = Number(response.headers.get("Retry-After"));
          return fail(Number.isSafeInteger(wait) && wait > 0
            ? `Request limit reached. Wait ${wait} seconds before retrying.`
            : "Request limit reached. Wait a moment before retrying.");
        }
        case 502: return fail(invalid);
        case 504: return fail(timeout);
        default: return fail("The verdict service is unavailable. Please try again.");
      }
    }
    const result = validateVerdictResponse(await response.json(), checked.value, [challenge]);
    if (!result.ok) return fail(invalid);
    if (result.value.mode !== mode) return fail("The AI mode changed. Return to your draft to start again.");
    return result;
  } catch (error) {
    if (signal.aborted) return fail(timeout);
    return fail(error instanceof SyntaxError ? invalid : "Connection interrupted. Check your network and try again.");
  }
}
