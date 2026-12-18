import { ERROR_STATUS, type ChallengeResponse, type ChallengesResponse } from "@/contracts/arena-api";
import {
  validateApiErrorResponse, validateChallengeId, validateChallengeResponse, validateChallengesResponse,
} from "@/contracts/arena-validation";

type Result =
  | ({ kind: "catalog" } & ChallengesResponse)
  | ({ kind: "detail" } & ChallengeResponse)
  | { kind: "error"; title: string; message: string };

export async function requestChallenges(id?: string, signal?: AbortSignal): Promise<Result> {
  const invalid = { kind: "error", title: "Invalid challenge request", message: "Open the catalog and choose an available challenge." } as const;
  const unexpected = { kind: "error", title: "Unexpected challenge response", message: "The challenge data could not be verified. Please try again." } as const;
  if (id !== undefined && !validateChallengeId(id).ok) return invalid;

  const path = id === undefined ? "/api/challenges" : `/api/challenges/${encodeURIComponent(id)}`;
  let response: Response;
  try {
    response = await fetch(path, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  } catch {
    return { kind: "error", title: "Could not reach the catalog", message: "Check your connection and try again." };
  }
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return unexpected;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return unexpected;
  }
  if (response.status !== 200) {
    const checked = validateApiErrorResponse(body);
    if (!checked.ok || ERROR_STATUS[checked.value.error.code] !== response.status) return unexpected;
    switch (checked.value.error.code) {
      case "VALIDATION_ERROR": return invalid;
      case "CHALLENGE_NOT_FOUND":
        return { kind: "error", title: "Challenge not found", message: "Choose another challenge from the catalog." };
      case "INTERNAL_ERROR":
        return { kind: "error", title: "Challenge data temporarily unavailable", message: "Please try again." };
      default: return unexpected;
    }
  }
  if (id === undefined) {
    const result = validateChallengesResponse(body);
    return result.ok ? { kind: "catalog", ...result.value } : unexpected;
  }
  const result = validateChallengeResponse(body, id);
  return result.ok ? { kind: "detail", ...result.value } : unexpected;
}
