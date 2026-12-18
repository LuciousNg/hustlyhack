import assert from "node:assert/strict";
import { test } from "node:test";
import example from "../docs/verdict-http-example.json";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { handleVerdict } from "../src/app/api/arena/verdict/handler";
import { protectArenaRequest } from "../src/app/api/arena/protected-route";
import { arenaProtectionConfig, createArenaProtection, type ArenaProtection } from "../src/app/api/arena/protection";
import { validateVerdictRequest } from "../src/contracts/arena-validation";
import { createAiProvider, type GenerationRequest } from "../src/lib/ai/provider";
import { AiProviderError } from "../src/lib/ai/provider-error";
import { retryDelay, retryTiming } from "../src/lib/ai/retry-policy";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession } from "../src/lib/evaluation/engine";
import type { QuestionProviderFactory } from "../src/lib/war-room/engine";

const google = {
  AI_MODE: "live", AI_PROVIDER: "gemini-native", AI_GEMINI_AUTH_MODE: "google-api-key",
  AI_BASE_URL: "https://generativelanguage.googleapis.com", AI_API_KEY: "private-key-sentinel",
  AI_MODEL_FAST: "gemini-3.5-flash-lite", AI_MODEL_REASONING: "gemini-3.8-flash",
};
const enabled = { ...google, AI_MAX_RETRIES: "1" };
const generation: GenerationRequest<unknown> = {
  purpose: "fast", input: "private-submission-sentinel", systemInstructions: "private-prompt-sentinel",
  maxOutputTokens: 80, control: { takeRetry: () => true },
  validate: (value) => value && typeof value === "object" && "ok" in value && value.ok === true
    ? { ok: true, value } : { ok: false },
};
const noWait = { wait: async () => {}, random: () => 0 };
const reply = (value: unknown) => Response.json({ candidates: [{
  finishReason: "STOP", content: { role: "model", parts: [{ text: JSON.stringify(value) }] },
}] });
const unavailable = () => new Response("private-error-sentinel", { status: 503 });

test("retry defaults to zero, validates live config and applies to direct Google Gemini only", async (t) => {
  t.mock.method(console, "info", () => {});
  for (const env of [
    google, { ...google, AI_MAX_RETRIES: "0" },
    { ...enabled, AI_GEMINI_AUTH_MODE: "xah-bearer", AI_BASE_URL: "https://api.xah.io" },
    { ...enabled, AI_PROVIDER: "openai-compatible", AI_BASE_URL: "https://gateway.example/v1" },
    { ...enabled, AI_PROVIDER: "anthropic", AI_BASE_URL: "https://api.anthropic.com" },
  ]) {
    let calls = 0;
    const provider = createAiProvider({ env, fetch: async () => { calls++; return unavailable(); } });
    await assert.rejects(provider.generate(generation), { code: "AI_UNAVAILABLE", status: 503 });
    assert.equal(calls, 1);
  }
  for (const value of ["", "-1", "2", "01", " 1", "1.0", "true", "NaN"]) {
    assert.throws(() => createAiProvider({ env: { ...google, AI_MAX_RETRIES: value } }), { code: "AI_UNAVAILABLE" });
  }
});

test("Google retries 503 once using the same request and records success or final failure", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const succeeds of [true, false]) {
    const requests: RequestInit[] = [];
    const waits: number[] = [];
    let budget = 0;
    let discarded = 0;
    const provider = createAiProvider({
      env: enabled, mock: { output: { ok: true } },
      fetch: async (_, options) => {
        requests.push(options!);
        if (requests.length === 1) return new Response(new ReadableStream({ cancel() { discarded++; } }), { status: 503 });
        return succeeds ? reply({ ok: true }) : unavailable();
      },
      timing: { wait: async (delay) => { waits.push(delay); }, random: () => 0.5 },
    });
    const result = provider.generate({ ...generation, control: { takeRetry: () => { budget++; return true; } } });
    if (succeeds) assert.deepEqual(await result, { mode: "live", value: { ok: true } });
    else await assert.rejects(result, { code: "AI_UNAVAILABLE", status: 503 });
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0], requests[1]);
    assert.equal(budget, 1);
    assert.equal(discarded, 1);
    assert.deepEqual(waits, [1250]);
    const line = String(log.mock.calls.at(-1)?.arguments[0]);
    const metric = JSON.parse(line);
    assert.match(metric.requestId, /^[\da-f-]{36}$/);
    assert.equal(metric.provider, "gemini-native");
    assert.equal(metric.model, enabled.AI_MODEL_FAST);
    assert.equal(metric.purpose, "fast");
    assert.equal(metric.attemptCount, 2);
    assert.equal(metric.retryCount, 1);
    assert.deepEqual(metric.attempts.map(({ attempt, upstreamStatus }: { attempt: number; upstreamStatus: number }) =>
      [attempt, upstreamStatus]), [[1, 503], [2, succeeds ? 200 : 503]]);
    assert.ok(metric.attempts.every(({ remainingMs }: { remainingMs: number }) => remainingMs >= 0));
    assert.equal(metric.retryEligibility, "eligible");
    assert.equal(metric.retryDelayMs, 1250);
    assert.equal(metric.retryOutcome, succeeds ? "succeeded" : "failed");
    assert.doesNotMatch(line, /private|authorization|bearer|api-key/i);
  }
});

test("HTTP status, provider exceptions and invalid output never retry", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const [first, errorCode, stage] of [
    ...[400, 401, 403, 404, 429, 502, 504].map((status) => [
      () => new Response(null, { status }), status === 429 ? "RATE_LIMITED" : "AI_UNAVAILABLE", undefined,
    ] as const),
    [() => { throw new Error("private-network-sentinel"); }, "AI_UNAVAILABLE", undefined],
    [() => { throw new AiProviderError("unavailable"); }, "AI_UNAVAILABLE", undefined],
    [() => new Response("{invalid"), "AI_OUTPUT_INVALID", "provider_json"],
    [() => Response.json({ promptFeedback: { blockReason: "SAFETY" } }), "AI_OUTPUT_INVALID", "provider_envelope"],
    [() => reply({ ok: false }), "AI_OUTPUT_INVALID", "output_shape"],
  ] as const) {
    let calls = 0;
    const provider = createAiProvider({ env: enabled, fetch: async () => { calls++; return first(); },
      timing: { wait: async () => assert.fail("Ineligible failure waited") } });
    const request = { ...generation, control: { takeRetry: () => assert.fail("Ineligible failure took retry budget") } };
    await assert.rejects(provider.generate(request), { code: errorCode });
    assert.equal(calls, 1);
    const metric = JSON.parse(String(log.mock.calls.at(-1)?.arguments[0]));
    assert.equal(metric.outputValidation?.[0].stage, stage);
  }
  await assert.rejects(createAiProvider({ env: enabled, fetch: async () => reply({ candidate: "invalid" }) }).generate({
    ...generation, validate: () => ({ ok: false, issues: [{
      rule: "evidence_utf16_offset", path: "question.evidence", message: "private-evidence-sentinel",
    }] }),
  }), { code: "AI_OUTPUT_INVALID" });
  const line = String(log.mock.calls.at(-1)?.arguments[0]);
  assert.equal(JSON.parse(line).attemptCount, 1);
  assert.equal(JSON.parse(line).outputValidation[0].stage, "domain_validation");
  assert.doesNotMatch(line, /private/);
});

test("retry jitter stays within range and honors valid seconds and HTTP-date Retry-After", async (t) => {
  t.mock.method(console, "info", () => {});
  const wallNow = Date.parse("Thu, 17 Dec 2026 08:00:00 GMT");
  assert.equal(retryDelay(null, wallNow, 0), 1000);
  assert.equal(retryDelay(null, wallNow, 0.999), 1500);
  for (const [header, expected] of [
    ["2", 2000], ["Thu, 17 Dec 2026 08:00:03 GMT", 3000],
    ["Thu, 17 Dec 2026 07:59:00 GMT", 1250], ["bad value", 1250], ["1", 1250],
  ] as const) {
    let calls = 0;
    const waits: number[] = [];
    const provider = createAiProvider({
      env: enabled, fetch: async () => ++calls === 1 ? new Response(null, { status: 503, headers: { "Retry-After": header } }) : reply({ ok: true }),
      timing: { wallNow: () => wallNow, random: () => 0.5, wait: async (ms) => { waits.push(ms); } },
    });
    await provider.generate(generation);
    assert.equal(calls, 2);
    assert.deepEqual(waits, [expected]);
  }
});

test("retry skips when capacity is absent or delay plus reserve exceeds the deadline", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const [control, header, elapsed, outcome] of [
    [undefined, "0", 0, "no_budget"],
    [generation.control, "60", 0, "insufficient_deadline"],
    [generation.control, "0", 4900, "insufficient_deadline"],
  ] as const) {
    let clock = 0;
    let calls = 0;
    const provider = createAiProvider({
      env: enabled, fetch: async () => {
        calls++;
        clock = elapsed;
        return new Response(null, { status: 503, headers: { "Retry-After": header } });
      },
      timing: { now: () => clock, random: () => 0, wait: async () => assert.fail("Skipped retry should not wait") },
    });
    await assert.rejects(provider.generate({ ...generation, control, timeoutMs: 6000 }), { code: "AI_UNAVAILABLE" });
    assert.equal(calls, 1);
    assert.equal(JSON.parse(String(log.mock.calls.at(-1)?.arguments[0])).retryOutcome, outcome);
  }
});

test("the same deadline aborts the second response body after first attempt and backoff", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const log = t.mock.method(console, "info", () => {});
  const reading = Promise.withResolvers<AbortSignal>();
  let now = 0;
  let calls = 0;
  let firstSignal: AbortSignal | null | undefined;
  const provider = createAiProvider({
    env: { ...enabled, AI_TIMEOUT_FAST_MS: "60000" },
    timing: { now: () => now, random: () => 0.999, wait: async (ms) => {
      assert.equal(ms, 1500);
      now += ms;
      t.mock.timers.tick(ms);
    } },
    fetch: async (_, init) => {
      calls++;
      const signal = init?.signal;
      assert.ok(signal);
      if (calls === 1) {
        firstSignal = signal;
        t.mock.timers.tick(12000);
        now += 12000;
        return unavailable();
      }
      assert.equal(signal, firstSignal);
      return new Response(new ReadableStream({ start(stream) {
        signal.addEventListener("abort", () => stream.error(signal.reason), { once: true });
        reading.resolve(signal);
      } }));
    },
  });
  const rejected = assert.rejects(provider.generate(generation), { code: "AI_TIMEOUT", status: 504 });
  const signal = await reading.promise;
  t.mock.timers.tick(46499);
  now += 46499;
  assert.equal(signal.aborted, false);
  now++;
  t.mock.timers.tick(1);
  await rejected;
  assert.equal(calls, 2);
  const metric = JSON.parse(String(log.mock.calls.at(-1)?.arguments[0]));
  assert.equal(metric.retryOutcome, "timed_out");
  assert.equal(metric.remainingMs, 0);
});

test("already aborted requests and cancellation during abortable backoff never send a retry", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const abortBefore of [false, true]) {
    const controller = new AbortController();
    const waiting = Promise.withResolvers<void>();
    let calls = 0;
    if (abortBefore) controller.abort();
    const provider = createAiProvider({
      env: enabled, fetch: async () => { calls++; return unavailable(); },
      timing: { wait: (ms, signal) => { waiting.resolve(); return retryTiming.wait(ms, signal); } },
    });
    const rejected = assert.rejects(provider.generate({ ...generation, control: {
      signal: controller.signal, takeRetry: () => assert.fail("Cancelled request spent another slot"),
    } }), { code: "AI_UNAVAILABLE" });
    if (!abortBefore) {
      await waiting.promise;
      controller.abort();
    }
    await rejected;
    assert.equal(calls, abortBefore ? 0 : 1);
    const metric = JSON.parse(String(log.mock.calls.at(-1)?.arguments[0]));
    assert.equal(metric.retryOutcome, abortBefore ? null : "cancelled");
  }
});

const defaults = arenaProtectionConfig({});
const completed = validateVerdictRequest(example.request, getChallengeRepository().listChallenges());
assert.ok(completed.ok);
const initial = { ...completed.value, turns: [] };

function question(guard: ArenaProtection, sessionId: string, provider: QuestionProviderFactory, signal?: AbortSignal) {
  const request = new Request("http://localhost/api/arena/question", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...initial, sessionId }), signal,
  });
  return protectArenaRequest("question", (generate) => handleQuestion(request, provider, generate), { protection: guard, mode: "live" });
}

test("question retry holds duplicate and concurrency guards, and each attempt spends shared quota", async (t) => {
  t.mock.method(console, "info", () => {});
  const guard = createArenaProtection({ ...defaults, hourlyGenerations: 2, concurrency: 1 });
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let calls = 0;
  const factory: QuestionProviderFactory = (draft) => createAiProvider({
    env: enabled, fetch: async () => ++calls === 1 ? unavailable() : reply(draft()),
    timing: { wait: async () => { entered.resolve(); await release.promise; } },
  });
  const pending = question(guard, "same-snapshot", factory);
  await entered.promise;
  const duplicate = await question(guard, "same-snapshot", factory);
  assert.equal(duplicate.status, 429);
  assert.match((await duplicate.json()).error.message, /already running/);
  assert.equal((await question(guard, "other-snapshot", factory)).status, 429);
  assert.equal(calls, 1);
  release.resolve();
  assert.equal((await pending).status, 200);
  assert.equal(calls, 2);
  assert.equal((await question(guard, "after-success", factory)).status, 429);
  assert.equal(calls, 2);
});

test("verdict shares the attempt budget and retry denial preserves the initial 503", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const quota of [1, 2]) {
    const guard = createArenaProtection({ ...defaults, hourlyGenerations: quota });
    let calls = 0;
    const request = new Request("http://localhost/api/arena/verdict", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(completed.value),
    });
    const response = await protectArenaRequest("verdict", (generate) => handleVerdict(request, (input, state, id, control) =>
      evaluateSession(input, state, (draft) => createAiProvider({
        env: enabled, fetch: async () => ++calls === 1 ? unavailable() : reply(draft()), timing: noWait,
      }), id, control), generate), { protection: guard, mode: "live" });
    assert.equal(response.status, quota === 1 ? 503 : 200);
    assert.equal(calls, quota);
    const metric = JSON.parse(String(log.mock.calls.at(-2)?.arguments[0]));
    assert.equal(metric.retryOutcome, quota === 1 ? "no_budget" : "succeeded");
    if (quota === 1) assert.deepEqual(await response.json(), {
      error: { code: "AI_UNAVAILABLE", message: "AI service is temporarily unavailable." },
    });
    assert.equal((await question(guard, "shared-budget", () => assert.fail("Either route exceeded quota"))).status, 429);
  }
});

test("cancelled backoff releases the slot and duplicate reservation without spending a retry", async (t) => {
  t.mock.method(console, "info", () => {});
  const guard = createArenaProtection({ ...defaults, hourlyGenerations: 2, concurrency: 1 });
  const controller = new AbortController();
  const waiting = Promise.withResolvers<void>();
  let calls = 0;
  const factory: QuestionProviderFactory = (draft) => createAiProvider({
    env: enabled, fetch: async () => ++calls === 1 ? unavailable() : reply(draft()),
    timing: { wait: (ms, signal) => { waiting.resolve(); return retryTiming.wait(ms, signal); } },
  });
  const pending = question(guard, "cancelled-snapshot", factory, controller.signal);
  await waiting.promise;
  controller.abort();
  assert.equal((await pending).status, 503);
  assert.equal(calls, 1);
  assert.equal((await question(guard, "cancelled-snapshot", factory)).status, 200);
  assert.equal(calls, 2);
});

test("mock stays network-free with retry enabled or invalid", async () => {
  for (const AI_MAX_RETRIES of ["1", "invalid"]) {
    const provider = createAiProvider({
      env: { AI_MODE: "mock", AI_MAX_RETRIES }, mock: { output: { ok: true } }, fetch: async () => assert.fail("Mock used network"),
    });
    assert.deepEqual(await provider.generate(generation), { mode: "mock", value: { ok: true } });
  }
});
