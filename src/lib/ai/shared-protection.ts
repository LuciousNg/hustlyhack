import { AiProviderError } from "./provider-error";
import { object, parseJson, readResponse } from "./provider-response";

type Environment = Readonly<Record<string, string | undefined>>;
const STORE_TIMEOUT_MS = 1_500;

// Redis runs the limit check, increment and first expiry as one atomic operation.
const consumeCounter = `
local current = redis.call("GET", KEYS[1])
if not current then
  redis.call("SET", KEYS[1], "1", "EX", ARGV[2])
  return {1, 0}
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  return redis.error_reply("Unexpected counter state")
end
if tonumber(current) >= tonumber(ARGV[1]) then
  return {0, math.max(1, ttl)}
end
redis.call("INCR", KEYS[1])
return {1, 0}
`;

function configuredLimit(value: string | undefined) {
  const limit = Number(value);
  if (!value || /\D/.test(value) || limit < 1 || limit > 10_000) {
    throw new AiProviderError("configuration");
  }
  return limit;
}

/** Live callers use the same Redis limits at admission and before dispatch. */
export function createSharedAiProtection(env: Environment, send: typeof fetch = fetch) {
  const mode = env.AI_RESOURCE_PROTECTION;
  if (mode !== undefined && mode !== "local" && mode !== "shared") throw new AiProviderError("configuration");
  const hosted = (env.VERCEL === "1" && env.VERCEL_ENV !== "development") ||
    env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "production";
  if (!hosted && mode !== "shared") return undefined;

  const base = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const namespace = env.AI_SHARED_BUDGET_NAMESPACE;
  if (!base || !/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/.test(base) ||
      !token || !/^[\x21-\x7e]+$/.test(token) || !namespace || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(namespace)) {
    throw new AiProviderError("configuration");
  }
  const requests = configuredLimit(env.AI_SHARED_REQUESTS_PER_MINUTE);
  const calls = configuredLimit(env.AI_SHARED_PROVIDER_CALLS_PER_HOUR);
  const endpoint = new URL(base);

  async function consume(bucket: "admission" | "provider", limit: number, windowSeconds: number, parent?: AbortSignal) {
    const timeout = AbortSignal.timeout(STORE_TIMEOUT_MS);
    const signal = parent ? AbortSignal.any([parent, timeout]) : timeout;
    try {
      signal.throwIfAborted();
      const response = await send(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(["EVAL", consumeCounter, "1", `shadow-arena:${namespace}:${bucket}`, String(limit), String(windowSeconds)]),
        signal,
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        throw new AiProviderError("unavailable");
      }
      const data = object(parseJson(await readResponse(response)));
      signal.throwIfAborted();
      const result = data?.result;
      if (data && !Object.hasOwn(data, "error") && Array.isArray(result) && result.length === 2) {
        const [allowed, retryAfter] = result;
        if (allowed === 1 && retryAfter === 0) return 0;
        if (allowed === 0 && Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= windowSeconds) return retryAfter;
      }
      throw new AiProviderError("unavailable");
    } catch {
      // A lost Redis response can still have debited the counter. Never retry or refund it.
      throw new AiProviderError("unavailable");
    }
  }

  return {
    admit: () => consume("admission", requests, 60),
    takeProviderCall: (signal: AbortSignal) => consume("provider", calls, 3_600, signal),
  };
}
