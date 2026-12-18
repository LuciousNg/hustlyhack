import { randomUUID } from "node:crypto";
import { ERROR_STATUS, type ApiErrorResponse, type VerdictRequest, type VerdictResponse } from "@/contracts/arena-api";
import { validateVerdictRequest, validateVerdictResponse, type ValidationResult } from "@/contracts/arena-validation";
import { AiProviderError } from "@/lib/ai/provider-error";
import { validationDiagnostics } from "@/lib/ai/output-diagnostics";
import type { GenerationControl } from "@/lib/ai/provider";
import { getChallengeRepository } from "@/lib/challenge-repository";
import { readArenaJson } from "../json-body";
import { ArenaLimitError, runGeneration, type GenerateArenaResponse } from "../protection";

type Evaluate = (input: VerdictRequest, state: "examining", requestId: string, control: GenerationControl) => Promise<ValidationResult<VerdictResponse>>;

const messages = {
  UNSUPPORTED_MEDIA_TYPE: "Send the request as application/json.",
  PAYLOAD_TOO_LARGE: "Request body exceeds 128 KiB.",
  INVALID_JSON: "Request body must contain valid UTF-8 JSON.",
  VALIDATION_ERROR: "Invalid verdict request.",
  CHALLENGE_NOT_FOUND: "Challenge not found.",
  INVALID_SESSION_STATE: "Complete all four answered turns before requesting a verdict.",
  INTERNAL_ERROR: "Verdict generation is temporarily unavailable.",
};

const noStore = { "Cache-Control": "no-store" };

function errorResponse(code: keyof typeof messages) {
  return Response.json({ error: { code, message: messages[code] } } satisfies ApiErrorResponse, {
    status: ERROR_STATUS[code], headers: noStore,
  });
}

export async function handleVerdict(
  request: Request,
  evaluate: Evaluate,
  generate: GenerateArenaResponse = runGeneration,
  requestId: string = randomUUID(),
): Promise<Response> {
  try {
    const payload = await readArenaJson(request);
    if (!payload.ok) return errorResponse(payload.code);

    const catalog = getChallengeRepository().listChallenges();
    const checked = validateVerdictRequest(payload.json, catalog);
    if (!checked.ok) return errorResponse(checked.code);

    return await generate(checked.value, async (takeRetry) => {
      // The contract carries an answered snapshot. Four validated turns qualify it to enter evaluation.
      const evaluation = await evaluate(checked.value, "examining", requestId, { signal: request.signal, takeRetry });
      if (!evaluation.ok) return errorResponse(evaluation.code);

      const response = validateVerdictResponse(evaluation.value, checked.value, catalog);
      if (!response.ok) {
        console.info(JSON.stringify({
          event: "arena_verdict_response", requestId, task: "verdict", purpose: "reasoning",
          status: 502, errorCode: "AI_OUTPUT_INVALID", outputValidation: validationDiagnostics(response.issues, true),
        }));
        throw new AiProviderError("output");
      }
      return Response.json(response.value, { headers: noStore });
    });
  } catch (error) {
    if (error instanceof ArenaLimitError) return error.toResponse();
    if (error instanceof AiProviderError) {
      return Response.json(error.toResponseBody(), { status: error.status, headers: noStore });
    }
    return errorResponse("INTERNAL_ERROR");
  }
}
