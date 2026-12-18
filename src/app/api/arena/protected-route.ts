import { randomUUID } from "node:crypto";
import { ERROR_STATUS, type ApiErrorResponse } from "@/contracts/arena-api";
import { validateApiErrorResponse } from "@/contracts/arena-validation";
import { AiProviderError } from "@/lib/ai/provider-error";
import { createSharedAiProtection } from "@/lib/ai/shared-protection";
import {
  ArenaLimitError, arenaProtectionConfig, createArenaProtection,
  type ArenaEndpoint, type ArenaProtection, type GenerateArenaResponse,
} from "./protection";

// Keep both route bundles on the same budget when they run in the same Node.js global context.
const processState = globalThis as typeof globalThis & { shadowArenaProtection?: ArenaProtection };

export async function protectArenaRequest(
  endpoint: ArenaEndpoint,
  handle: (generate: GenerateArenaResponse, requestId: string) => Promise<Response>,
  { protection, env = process.env, mode = env.AI_MODE, resourceFetch }: {
    protection?: ArenaProtection;
    env?: Readonly<Record<string, string | undefined>>;
    mode?: string;
    resourceFetch?: typeof fetch;
  } = {},
) {
  const started = performance.now();
  const requestId = randomUUID();
  let limit: ArenaLimitError["reason"] | undefined;
  let generationMs: number | undefined;
  let response: Response;
  try {
    const guard = protection ?? (processState.shadowArenaProtection ??= createArenaProtection(arenaProtectionConfig(env)));
    guard.admit();
    if (mode === "live") {
      const shared = createSharedAiProtection(env, resourceFetch);
      const retryAfter = await shared?.admit();
      if (retryAfter) throw new ArenaLimitError("shared_request_rate", retryAfter);
    }
    response = await handle(async (input, run) => {
      try {
        return await guard.generate(endpoint, mode, input, async (takeRetry) => {
          const generationStarted = performance.now();
          try {
            return await run(takeRetry);
          } finally {
            generationMs = Math.round((performance.now() - generationStarted) * 100) / 100;
          }
        });
      } catch (error) {
        if (error instanceof ArenaLimitError) limit = error.reason;
        throw error;
      }
    }, requestId);
  } catch (error) {
    if (error instanceof ArenaLimitError) {
      limit = error.reason;
      response = error.toResponse();
    } else if (error instanceof AiProviderError) {
      response = Response.json(error.toResponseBody(), { status: error.status });
    } else {
      response = Response.json({
        error: { code: "INTERNAL_ERROR", message: "Arena is temporarily unavailable." },
      } satisfies ApiErrorResponse, { status: ERROR_STATUS.INTERNAL_ERROR });
    }
  }
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Request-ID", requestId);
  const totalMs = Math.round((performance.now() - started) * 100) / 100;
  const error = response.ok ? null : validateApiErrorResponse(await response.clone().json().catch(() => null));
  console.info(JSON.stringify({
    event: "arena_request", requestId, endpoint, status: response.status,
    totalMs, generationMs: generationMs ?? null, errorCode: error?.ok ? error.value.error.code : null, limit: limit ?? null,
  }));
  return response;
}
