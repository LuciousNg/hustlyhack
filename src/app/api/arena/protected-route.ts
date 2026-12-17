import { randomUUID } from "node:crypto";
import { ERROR_STATUS, type ApiErrorResponse } from "@/contracts/arena-api";
import { AiProviderError } from "@/lib/ai/provider-error";
import {
  ArenaLimitError, arenaProtectionConfig, createArenaProtection,
  type ArenaEndpoint, type ArenaProtection, type GenerateArenaResponse,
} from "./protection";

// Keep both route bundles on the same budget when they run in the same Node.js global context.
const processState = globalThis as typeof globalThis & { shadowArenaProtection?: ArenaProtection };

export async function protectArenaRequest(
  endpoint: ArenaEndpoint,
  handle: (generate: GenerateArenaResponse) => Promise<Response>,
  { protection, mode = process.env.AI_MODE }: { protection?: ArenaProtection; mode?: string } = {},
) {
  const requestId = randomUUID();
  let limit: ArenaLimitError["reason"] | undefined;
  let providerError: AiProviderError["code"] | undefined;
  let generationMs: number | undefined;
  let response: Response;
  try {
    const guard = protection ?? (processState.shadowArenaProtection ??= createArenaProtection(arenaProtectionConfig(process.env)));
    guard.admit();
    response = await handle(async (input, run) => {
      try {
        return await guard.generate(endpoint, mode, input, async (takeRetry) => {
          const started = performance.now();
          try {
            return await run(takeRetry);
          } finally {
            generationMs = Math.round((performance.now() - started) * 100) / 100;
          }
        });
      } catch (error) {
        if (error instanceof ArenaLimitError) limit = error.reason;
        if (error instanceof AiProviderError) providerError = error.code;
        throw error;
      }
    });
  } catch (error) {
    if (error instanceof ArenaLimitError) {
      limit = error.reason;
      response = error.toResponse();
    } else {
      response = Response.json({
        error: { code: "INTERNAL_ERROR", message: "Arena is temporarily unavailable." },
      } satisfies ApiErrorResponse, { status: ERROR_STATUS.INTERNAL_ERROR });
    }
  }
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Request-ID", requestId);
  console.info(JSON.stringify({
    event: "arena_request", requestId, endpoint, status: response.status,
    generationMs: generationMs ?? null, providerError: providerError ?? null, limit: limit ?? null,
  }));
  return response;
}
