import { setTimeout } from "node:timers/promises";
import { AiProviderError } from "./provider-error";

// Leave at least one second for the final upstream attempt and body read.
export const MIN_RETRY_ATTEMPT_MS = 1_000;

export function configuredRetries(value: string | undefined): 0 | 1 {
  if (value === undefined || value === "0") return 0;
  if (value === "1") return 1;
  throw new AiProviderError("configuration");
}

const HTTP_DATE = /^(?:[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT|[A-Z][a-z]+, \d{2}-[A-Z][a-z]{2}-\d{2} \d{2}:\d{2}:\d{2} GMT|[A-Z][a-z]{2} [A-Z][a-z]{2} {1,2}\d{1,2} \d{2}:\d{2}:\d{2} \d{4})$/;

export const retryTiming = {
  now: () => performance.now(),
  wallNow: () => Date.now(),
  random: () => Math.random(),
  async wait(ms: number, signal: AbortSignal) {
    await setTimeout(ms, undefined, { signal });
  },
};

export function retryDelay(retryAfter: string | null, wallNow: number, random: number) {
  const backoff = 1_000 + Math.floor(random * 501);
  if (!retryAfter) return backoff;
  const headerDelay = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1_000
    : HTTP_DATE.test(retryAfter) ? Date.parse(retryAfter) - wallNow : NaN;
  return Number.isNaN(headerDelay) ? backoff : Math.ceil(Math.max(backoff, headerDelay));
}
