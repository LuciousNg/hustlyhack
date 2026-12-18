import { randomUUID } from "node:crypto";
import { ERROR_STATUS, type ApiErrorResponse } from "@/contracts/arena-api";
import { validateQuestionRequest } from "@/contracts/arena-validation";
import { AiProviderError } from "@/lib/ai/provider-error";
import { getChallengeRepository } from "@/lib/challenge-repository";
import { generateQuestion, type QuestionPerformance, type QuestionProviderFactory } from "@/lib/war-room/engine";
import { readArenaJson } from "../json-body";
import { ArenaLimitError, runGeneration, type GenerateArenaResponse } from "../protection";

const messages = {
  UNSUPPORTED_MEDIA_TYPE: "Send the request as application/json.",
  PAYLOAD_TOO_LARGE: "Request body exceeds 128 KiB.",
  INVALID_JSON: "Request body must contain valid UTF-8 JSON.",
  VALIDATION_ERROR: "Invalid question request.",
  CHALLENGE_NOT_FOUND: "Challenge not found.",
  INVALID_SESSION_STATE: "No further questions remain in this session.",
  INTERNAL_ERROR: "Question generation is temporarily unavailable.",
};

function errorResponse(code: keyof typeof messages) {
  return Response.json({ error: { code, message: messages[code] } } satisfies ApiErrorResponse, { status: ERROR_STATUS[code] });
}

async function prepareRequest(request: Request) {
  const payload = await readArenaJson(request);
  if (!payload.ok) return payload;

  const catalog = getChallengeRepository().listChallenges();
  const checked = validateQuestionRequest(payload.json, catalog);
  if (!checked.ok) return checked;
  const challenge = catalog.find((entry) => entry.id === checked.value.challengeId);
  if (!challenge) return { ok: false, code: "CHALLENGE_NOT_FOUND" } as const;
  return { ok: true, request: checked.value, challenge } as const;
}

function milliseconds(time: number | undefined) {
  return time === undefined ? null : Math.round(time * 100) / 100;
}

export async function handleQuestion(
  request: Request,
  makeProvider: QuestionProviderFactory,
  generate: GenerateArenaResponse = runGeneration,
  requestId: string = randomUUID(),
): Promise<Response> {
  const started = performance.now();
  const timing: QuestionPerformance = {};
  let requestValidationMs: number | undefined;
  let response: Response;
  try {
    const prepared = await prepareRequest(request);
    requestValidationMs = performance.now() - started;
    if (!prepared.ok) {
      response = errorResponse(prepared.code);
    } else {
      response = await generate(prepared.request, async (takeRetry) => {
        const body = await generateQuestion(prepared.request, prepared.challenge, makeProvider, timing, requestId, {
          signal: request.signal, takeRetry,
        });
        return Response.json(body, { headers: { "Cache-Control": "no-store" } });
      });
    }
  } catch (error) {
    requestValidationMs ??= performance.now() - started;
    if (error instanceof ArenaLimitError) {
      response = error.toResponse();
    } else if (error instanceof AiProviderError) {
      response = Response.json(error.toResponseBody(), { status: error.status });
    } else {
      response = errorResponse("INTERNAL_ERROR");
    }
  }

  console.info(JSON.stringify({
    event: "war_room_question_timing",
    requestId,
    status: response.status,
    mode: timing.mode ?? null,
    purpose: timing.purpose ?? null,
    systemPromptBytes: timing.systemPromptBytes ?? null,
    promptDataBytes: timing.promptDataBytes ?? null,
    requestValidationMs: milliseconds(requestValidationMs),
    promptConstructionMs: milliseconds(timing.promptConstructionMs),
    providerRequestMs: milliseconds(timing.providerRequestMs),
    structuredOutputValidationMs: milliseconds(timing.structuredOutputValidationMs),
    totalMs: milliseconds(performance.now() - started),
  }));
  return response;
}
