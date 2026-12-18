import { createHmac, randomBytes } from "node:crypto";
import { ERROR_STATUS, type ApiErrorResponse, type QuestionRequest } from "@/contracts/arena-api";

export type ArenaEndpoint = "question" | "verdict";
type LimitReason = "request_rate" | "shared_request_rate" | "generation_quota" | "concurrency" | "duplicate" | "snapshot_capacity";

const configFields = {
  requestLimit: { env: "AI_RATE_MAX_REQUESTS", fallback: 60, max: 10_000 },
  windowSeconds: { env: "AI_RATE_WINDOW_SECONDS", fallback: 60, max: 3600 },
  concurrency: { env: "AI_MAX_CONCURRENT_REQUESTS", fallback: 2, max: 32 },
  hourlyGenerations: { env: "AI_MAX_GENERATIONS_PER_HOUR", fallback: 120, max: 10_000 },
  duplicateSeconds: { env: "AI_DUPLICATE_TTL_SECONDS", fallback: 30, max: 300 },
};

export function arenaProtectionConfig(env: Readonly<Record<string, string | undefined>>) {
  function integer({ env: name, fallback, max }: (typeof configFields)[keyof typeof configFields]) {
    const configured = env[name];
    if (configured === undefined) return fallback;
    const value = Number(configured);
    if (!/^\d+$/.test(configured) || !Number.isInteger(value) || value < 1 || value > max) {
      throw new Error(`Invalid server protection setting: ${name}`);
    }
    return value;
  }

  return {
    requestLimit: integer(configFields.requestLimit),
    windowMs: integer(configFields.windowSeconds) * 1000,
    concurrency: integer(configFields.concurrency),
    hourlyGenerations: integer(configFields.hourlyGenerations),
    duplicateMs: integer(configFields.duplicateSeconds) * 1000,
  };
}

export class ArenaLimitError extends Error {
  constructor(readonly reason: LimitReason, readonly retryAfterSeconds: number) {
    super("Arena request limited");
  }

  toResponse(): Response {
    return Response.json({
      error: {
        code: "RATE_LIMITED",
        message: this.reason === "duplicate"
          ? "This request is already running or recently succeeded. Try again later."
          : "Arena temporarily reached its usage limit. Try again later.",
        retryAfterSeconds: this.retryAfterSeconds,
      },
    } satisfies ApiErrorResponse, {
      status: ERROR_STATUS.RATE_LIMITED,
      headers: { "Cache-Control": "no-store", "Retry-After": String(this.retryAfterSeconds) },
    });
  }
}

const HOUR_MS = 3_600_000;
const MAX_SNAPSHOTS = 512;
const BUSY_RETRY_SECONDS = 2;

function secondsUntil(end: number, now: number) {
  return Math.max(1, Math.ceil((end - now) / 1000));
}

function fixedWindow(max: number, durationMs: number, reason: LimitReason) {
  let endsAt = 0;
  let count = 0;
  return (now: number) => {
    if (now >= endsAt) {
      count = 0;
      endsAt = now + durationMs;
    }
    if (count >= max) throw new ArenaLimitError(reason, secondsUntil(endsAt, now));
    count++;
  };
}

function orderedKeys(_key: string, value: unknown): unknown {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

export function createArenaProtection(config: ReturnType<typeof arenaProtectionConfig>, now = () => performance.now()) {
  const takeRequest = fixedWindow(config.requestLimit, config.windowMs, "request_rate");
  const takeGeneration = fixedWindow(config.hourlyGenerations, HOUR_MS, "generation_quota");
  const key = randomBytes(32);
  const snapshots = new Map<string, number>();
  let active = 0;

  function admit() {
    takeRequest(now());
  }

  async function generate(endpoint: ArenaEndpoint, mode: string | undefined, input: QuestionRequest, run: RunGeneration) {
    const started = now();
    for (const [hash, deadline] of snapshots) {
      if (deadline <= started) snapshots.delete(hash);
    }

    // Only validated, bounded snapshots reach this point. Object key order is immaterial.
    const hash = createHmac("sha256", key).update(JSON.stringify([endpoint, mode, input], orderedKeys)).digest("hex");
    const existing = snapshots.get(hash);
    if (existing !== undefined) {
      const retry = Number.isFinite(existing) ? secondsUntil(existing, started) : BUSY_RETRY_SECONDS;
      throw new ArenaLimitError("duplicate", retry);
    }
    if (active >= config.concurrency) throw new ArenaLimitError("concurrency", BUSY_RETRY_SECONDS);
    if (snapshots.size >= MAX_SNAPSHOTS) throw new ArenaLimitError("snapshot_capacity", BUSY_RETRY_SECONDS);
    takeGeneration(started);

    // Reserve synchronously before awaiting provider work so competing requests cannot enter twice.
    snapshots.set(hash, Infinity);
    active++;
    let retryAvailable = true;
    function takeRetry() {
      if (!retryAvailable) return false;
      retryAvailable = false;
      try {
        takeGeneration(now());
        return true;
      } catch (error) {
        if (error instanceof ArenaLimitError && error.reason === "generation_quota") return false;
        throw error;
      }
    }
    try {
      const response = await run(takeRetry);
      if (response.ok) snapshots.set(hash, now() + config.duplicateMs);
      return response;
    } finally {
      retryAvailable = false;
      active--;
      if (snapshots.get(hash) === Infinity) snapshots.delete(hash);
    }
  }

  return { admit, generate };
}

export type ArenaProtection = ReturnType<typeof createArenaProtection>;
type RunGeneration = (takeRetry?: () => boolean) => Promise<Response>;
export type GenerateArenaResponse = (input: QuestionRequest, run: RunGeneration) => Promise<Response>;
export const runGeneration: GenerateArenaResponse = (_input, run) => run();
