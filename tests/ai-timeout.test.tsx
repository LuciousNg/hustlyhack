import assert from "node:assert/strict";
import { test } from "node:test";
import { createAiProvider, type GenerationRequest } from "../src/lib/ai/provider";
import { AiProviderError } from "../src/lib/ai/provider-error";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { protectArenaRequest } from "../src/app/api/arena/protected-route";
import { arenaProtectionConfig, createArenaProtection } from "../src/app/api/arena/protection";

const env = {
  AI_MODE: "live", AI_API_KEY: "synthetic-timeout-key", AI_BASE_URL: "https://provider.example/v1",
  AI_MODEL_FAST: "same-model", AI_MODEL_REASONING: "same-model",
};
const generation: GenerationRequest<{ ok: boolean }> = {
  purpose: "fast", input: "Synthetic input", systemInstructions: "Return JSON", maxOutputTokens: 40,
  validate(value) {
    return value && typeof value === "object" && "ok" in value && value.ok === true
      ? { ok: true, value: { ok: true } } : { ok: false };
  },
};

function completion(value: unknown) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(value) } }] });
}

function waitForAbort(signal: AbortSignal) {
  return new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
}

function expectTimeout(error: unknown) {
  assert.ok(error instanceof AiProviderError);
  assert.equal(error.code, "AI_TIMEOUT");
  assert.equal(error.status, 504);
  return true;
}

test("default and configured deadlines apply per purpose even when both purposes share a model", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const log = t.mock.method(console, "info", () => {});
  for (const transport of ["openai-compatible", "anthropic"] as const) {
    for (const [options, purpose, deadline] of [
      [{}, "fast", 30_000], [{}, "reasoning", 30_000],
      [{ AI_TIMEOUT_FAST_MS: "60000", AI_TIMEOUT_REASONING_MS: "120000" }, "fast", 60_000],
      [{ AI_TIMEOUT_FAST_MS: "60000", AI_TIMEOUT_REASONING_MS: "120000" }, "reasoning", 120_000],
    ] as const) {
      let signal: AbortSignal | undefined;
      let calls = 0;
      const provider = createAiProvider({
        env: { ...env, ...options, AI_PROVIDER: transport, AI_BASE_URL: transport === "anthropic" ? "https://api.anthropic.com" : env.AI_BASE_URL },
        fetch: async (_, init) => {
          calls++;
          signal = init?.signal ?? undefined;
          assert.ok(signal);
          return waitForAbort(signal);
        },
      });
      const checked = assert.rejects(provider.generate({ ...generation, purpose }), expectTimeout);
      t.mock.timers.tick(deadline - 1);
      assert.equal(signal?.aborted, false);
      t.mock.timers.tick(1);
      await checked;
      assert.equal(calls, 1);
      const metric = JSON.parse(String(log.mock.calls.at(-1)?.arguments[0]));
      assert.equal(metric.purpose, purpose);
      assert.equal(metric.timeoutMs, deadline);
      assert.equal(metric.provider, transport);
      assert.equal(metric.errorCode, "AI_TIMEOUT");
    }
  }
});

test("invalid live timeout settings fail before transport and mock ignores them", async () => {
  for (const name of ["AI_TIMEOUT_FAST_MS", "AI_TIMEOUT_REASONING_MS"]) {
    for (const value of ["NaN", "Infinity", "-1000", "1000.0", "1000.5", "1e4", "999", "120001", "", " 1000", "1000\n"]) {
      assert.throws(() => createAiProvider({ env: { ...env, [name]: value } }), { code: "AI_UNAVAILABLE", status: 503 });
    }
  }
  const mock = createAiProvider({
    env: { AI_MODE: "mock", AI_TIMEOUT_REASONING_MS: "Infinity" }, mock: { output: { ok: true } },
    fetch: async () => assert.fail("Mock must not access the network"),
  });
  assert.deepEqual(await mock.generate(generation), { mode: "mock", value: { ok: true } });
});

test("hosted Vercel live deadlines leave room for request reading and preserve local and mock behavior", async () => {
  const fetch = async () => assert.fail("Configuration checks must not send provider requests");
  for (const VERCEL_ENV of ["preview", "production", undefined]) {
    const hosted = {
      ...env, VERCEL: "1", VERCEL_ENV, AI_TIMEOUT_FAST_MS: "60000", AI_TIMEOUT_REASONING_MS: "90000",
      UPSTASH_REDIS_REST_URL: "https://timeout-test.upstash.io", UPSTASH_REDIS_REST_TOKEN: "synthetic-store-key",
      AI_SHARED_BUDGET_NAMESPACE: "timeout-tests", AI_SHARED_REQUESTS_PER_MINUTE: "60", AI_SHARED_PROVIDER_CALLS_PER_HOUR: "120",
    };
    assert.equal(createAiProvider({ env: hosted, fetch }).mode, "live");
    for (const variable of ["AI_TIMEOUT_FAST_MS", "AI_TIMEOUT_REASONING_MS"]) {
      assert.throws(() => createAiProvider({ env: { ...hosted, [variable]: "90001" }, fetch }),
        { code: "AI_UNAVAILABLE", status: 503 });
    }
  }

  const extendedLocal = { ...env, AI_TIMEOUT_REASONING_MS: "120000" };
  assert.equal(createAiProvider({ env: extendedLocal, fetch }).mode, "live");
  assert.equal(createAiProvider({ env: { ...extendedLocal, VERCEL: "1", VERCEL_ENV: "development" }, fetch }).mode, "live");
  const mock = createAiProvider({
    env: { AI_MODE: "mock", VERCEL: "1", VERCEL_ENV: "preview", AI_TIMEOUT_REASONING_MS: "120000" },
    mock: { output: { ok: true } }, fetch,
  });
  assert.deepEqual(await mock.generate(generation), { mode: "mock", value: { ok: true } });
});

test("the configured deadline covers the body even after headers arrive", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(console, "info", () => {});
  const provider = createAiProvider({
    env: { ...env, AI_TIMEOUT_FAST_MS: "1000" },
    fetch: async (_, init) => new Response(new ReadableStream({ start(controller) {
      const signal = init?.signal;
      assert.ok(signal);
      signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
    } })),
  });
  const checked = assert.rejects(provider.generate(generation), expectTimeout);
  await Promise.resolve();
  t.mock.timers.tick(1000);
  await checked;
});

test("success and network failure clear the provider timer", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(console, "info", () => {});
  const schedule = t.mock.method(globalThis, "setTimeout");
  const clear = t.mock.method(globalThis, "clearTimeout");
  for (const succeeds of [true, false]) {
    const provider = createAiProvider({ env, fetch: async () => {
      if (!succeeds) throw new Error("Synthetic network failure");
      return completion({ ok: true });
    } });
    if (succeeds) await provider.generate(generation);
    else await assert.rejects(provider.generate(generation), { code: "AI_UNAVAILABLE", status: 503 });
    const timer = schedule.mock.calls.findLast(({ arguments: args }) => args[1] === 30_000);
    assert.ok(timer);
    assert.ok(clear.mock.calls.some(({ arguments: args }) => args[0] === timer.result));
    schedule.mock.resetCalls();
    clear.mock.resetCalls();
  }
});

test("War Room returns 504, suppresses duplicates in flight and releases its slot after timeout", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(console, "info", () => {});
  const protection = createArenaProtection({ ...arenaProtectionConfig({}), concurrency: 1 });
  const entered = Promise.withResolvers<void>();
  let providerCalls = 0;
  const request = (sessionId: string) => protectArenaRequest("question", (generate) => handleQuestion(new Request("http://localhost/api/arena/question", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, challengeId: "campus-room-pilot", submission: "Use synthetic room bookings.", turns: [] }),
  }), (fixture) => createAiProvider({
    env: { ...env, AI_TIMEOUT_FAST_MS: "1000" },
    mock: { output: fixture() },
    fetch: async (_, init) => {
      if (++providerCalls > 1) return completion(fixture());
      assert.ok(init?.signal);
      entered.resolve();
      return waitForAbort(init.signal);
    },
  }), generate), { protection, mode: "live" });

  const pending = request("timeout-session");
  await entered.promise;
  assert.equal((await request("timeout-session")).status, 429);
  assert.equal((await request("competing-session")).status, 429);
  t.mock.timers.tick(1000);
  const result = await pending;
  assert.equal(result.status, 504);
  assert.equal((await result.json()).error.code, "AI_TIMEOUT");
  assert.equal(providerCalls, 1);
  assert.equal((await request("timeout-session")).status, 200);
  assert.equal(providerCalls, 2);
});
