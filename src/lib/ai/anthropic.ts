import type { LiveGeneration } from "./provider";
import { AiProviderError } from "./provider-error";
import { object } from "./provider-response";

const ORIGIN = "https://api.anthropic.com";
const PATH = "/v1/messages";
const API_VERSION = "2026-10-21";
const THINKING_RESERVE = { fast: 2048, reasoning: 4096 } as const;

export function anthropicTransport(base: URL, key: string) {
  const path = base.pathname.replace(/\/+$/, "");
  if (base.origin !== ORIGIN || !["", "/v1", PATH].includes(path)) {
    throw new AiProviderError("configuration");
  }

  return {
    endpoint: () => `${ORIGIN}${PATH}`,
    headers: { "x-api-key": key, "anthropic-version": API_VERSION },
    encode({ messages: [system, user], model, purpose, effort, maxOutputTokens }: LiveGeneration) {
      return {
        model,
        system: system.content,
        messages: [user],
        // Claude counts both adaptive thinking and visible text against max_tokens.
        max_tokens: maxOutputTokens + THINKING_RESERVE[purpose],
        thinking: { type: "adaptive", display: "omitted" },
        ...(effort ? { output_config: { effort } } : {}),
        stream: false,
      };
    },
    text: responseText,
  };
}

function responseText(envelope: unknown) {
  const message = object(envelope);
  if (message?.type !== "message" || message.role !== "assistant" || message.stop_reason !== "end_turn" ||
      !Array.isArray(message.content)) {
    throw new AiProviderError("output");
  }

  const parts: string[] = [];
  for (const entry of message.content) {
    const block = object(entry);
    if (block?.type === "thinking" || block?.type === "redacted_thinking") continue;
    if (block?.type !== "text" || typeof block.text !== "string") throw new AiProviderError("output");
    parts.push(block.text);
  }
  const text = parts.join("");
  if (!text.trim()) throw new AiProviderError("output");
  return text;
}

export function anthropicUsage(envelope: unknown) {
  const usage = object(object(envelope)?.usage);
  if (!usage) return null;
  const tokens = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
  return {
    inputTokens: tokens(usage.input_tokens),
    outputTokens: tokens(usage.output_tokens),
    thinkingTokens: tokens(object(usage.output_tokens_details)?.thinking_tokens),
  };
}
