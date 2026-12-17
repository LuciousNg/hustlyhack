import { AiProviderError } from "./provider-error";

const MAX_RESPONSE_BYTES = 256 * 1024;

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new AiProviderError("output");
  }
}

export async function readResponse(response: Response): Promise<string> {
  if (!response.body) throw new AiProviderError("output");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decode();
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) throw new AiProviderError("output");
      text += decode(value);
    }
  } finally {
    reader.releaseLock();
  }

  function decode(chunk?: Uint8Array) {
    try {
      return decoder.decode(chunk, { stream: chunk !== undefined });
    } catch {
      throw new AiProviderError("output");
    }
  }
}

export function object(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Record<string, unknown>;
}
