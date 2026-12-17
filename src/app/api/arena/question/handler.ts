import { ERROR_STATUS, LIMITS, type ApiErrorResponse } from "@/contracts/arena-api";
import { validateQuestionRequest } from "@/contracts/arena-validation";
import { AiProviderError } from "@/lib/ai/provider-error";
import { getChallengeRepository } from "@/lib/challenge-repository";
import { generateQuestion, type QuestionProviderFactory } from "@/lib/war-room/engine";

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

async function readPayload(request: Request) {
  const length = request.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > LIMITS.bodyBytes) {
    return { ok: false, code: "PAYLOAD_TOO_LARGE" } as const;
  }
  if (!request.body) return { ok: false, code: "INVALID_JSON" } as const;

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMITS.bodyBytes) {
        void reader.cancel().catch(() => {});
        return { ok: false, code: "PAYLOAD_TOO_LARGE" } as const;
      }
      text += decoder.decode(value, { stream: true });
    }
    const json: unknown = JSON.parse(text + decoder.decode());
    return { ok: true, json } as const;
  } catch {
    void reader.cancel().catch(() => {});
    return { ok: false, code: "INVALID_JSON" } as const;
  } finally {
    reader.releaseLock();
  }
}

export async function handleQuestion(request: Request, makeProvider: QuestionProviderFactory): Promise<Response> {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") return errorResponse("UNSUPPORTED_MEDIA_TYPE");

  try {
    const payload = await readPayload(request);
    if (!payload.ok) return errorResponse(payload.code);

    const catalog = getChallengeRepository().listChallenges();
    const checked = validateQuestionRequest(payload.json, catalog);
    if (!checked.ok) return errorResponse(checked.code);
    const challenge = catalog.find((entry) => entry.id === checked.value.challengeId);
    if (!challenge) return errorResponse("CHALLENGE_NOT_FOUND");

    const response = await generateQuestion(checked.value, challenge, makeProvider);
    return Response.json(response, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return Response.json(error.toResponseBody(), { status: error.status });
    }
    return errorResponse("INTERNAL_ERROR");
  }
}
