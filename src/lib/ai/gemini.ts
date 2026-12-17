import type { LiveGeneration, ModelPurpose } from "./provider";
import { AiProviderError } from "./provider-error";
import { object } from "./provider-response";

const GOOGLE_ORIGIN = "https://generativelanguage.googleapis.com";
const XAH_ORIGIN = "https://api.xah.io";
const VERSION_PATH = "/v1beta";
const STANDARD_LEVELS = ["low", "medium", "high"];
const MINIMAL_LEVELS = ["minimal", ...STANDARD_LEVELS];

// Use documented model IDs for an explicit level. Rolling aliases can change capabilities.
const thinkingLevels = new Map([
  ["gemini-3.1-flash-lite", MINIMAL_LEVELS],
  ["gemini-3.5-flash-lite", MINIMAL_LEVELS],
  ["gemini-3.6-flash", MINIMAL_LEVELS],
  ["gemini-3.8-flash", STANDARD_LEVELS],
  ["gemini-3-flash-preview", MINIMAL_LEVELS],
]);

function configureModel({ model, effort }: { model: string; effort?: string }) {
  if (!/^gemini-[a-z0-9][a-z0-9.-]{0,92}$/.test(model)) throw new AiProviderError("configuration");
  const level = effort?.trim();
  if (!level) return undefined;
  if (!thinkingLevels.get(model)?.includes(level)) throw new AiProviderError("configuration");
  return level.toUpperCase();
}

export function geminiTransport(
  base: URL,
  key: string,
  auth: string | undefined,
  models: Record<ModelPurpose, { model: string; effort?: string }>,
) {
  const origin = auth === "google-api-key" ? GOOGLE_ORIGIN : auth === "xah-bearer" ? XAH_ORIGIN : undefined;
  const path = base.pathname.replace(/\/+$/, "");
  if (!origin || base.origin !== origin || (path !== "" && path !== VERSION_PATH)) {
    throw new AiProviderError("configuration");
  }
  const levels = { fast: configureModel(models.fast), reasoning: configureModel(models.reasoning) };
  const headers = new Headers();
  if (auth === "google-api-key") headers.set("x-goog-api-key", key);
  else headers.set("Authorization", `Bearer ${key}`);

  return {
    endpoint: (model: string) => `${origin}${VERSION_PATH}/models/${model}:generateContent`,
    headers: Object.fromEntries(headers),
    encode({ messages: [system, user], purpose, maxOutputTokens, outputSchema }: LiveGeneration) {
      const thinkingLevel = levels[purpose];
      return {
        systemInstruction: { parts: [{ text: system.content }] },
        contents: [{ role: user.role, parts: [{ text: user.content }] }],
        generationConfig: {
          candidateCount: 1,
          maxOutputTokens,
          responseMimeType: "application/json",
          ...(outputSchema ? { responseJsonSchema: outputSchema } : {}),
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        },
      };
    },
    text: responseText,
  };
}

function responseText(envelope: unknown) {
  const response = object(envelope);
  const blocked = object(response?.promptFeedback)?.blockReason;
  const candidates = response?.candidates;
  const candidate = Array.isArray(candidates) && candidates.length === 1 ? object(candidates[0]) : undefined;
  const content = object(candidate?.content);
  if (blocked !== undefined && blocked !== "BLOCK_REASON_UNSPECIFIED") {
    throw new AiProviderError("output", [{
      stage: "provider_envelope", category: "PROVIDER_OUTPUT_BLOCKED", rule: "gemini_prompt_block",
    }]);
  }
  if (candidate?.finishReason === "SAFETY") {
    throw new AiProviderError("output", [{
      stage: "provider_envelope", category: "PROVIDER_OUTPUT_BLOCKED", rule: "gemini_candidate_safety",
    }]);
  }
  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new AiProviderError("output", [{
      stage: "provider_envelope", category: "PROVIDER_OUTPUT_TRUNCATED", rule: "gemini_token_limit",
    }]);
  }
  if (candidate?.finishReason !== "STOP" || content?.role !== "model" || !Array.isArray(content.parts)) {
    throw new AiProviderError("output");
  }
  const parts: string[] = [];
  for (const entry of content.parts) {
    const part = object(entry);
    if (part?.thought === true) continue;
    if (typeof part?.text !== "string" || (part.thought !== undefined && part.thought !== false)) {
      throw new AiProviderError("output");
    }
    parts.push(part.text);
  }
  const text = parts.join("");
  if (!text.trim()) throw new AiProviderError("output");
  return text;
}

export function geminiUsage(envelope: unknown) {
  const usage = object(object(envelope)?.usageMetadata);
  if (!usage) return null;
  const tokens = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
  return {
    inputTokens: tokens(usage.promptTokenCount),
    outputTokens: tokens(usage.candidatesTokenCount),
    thinkingTokens: tokens(usage.thoughtsTokenCount),
  };
}
