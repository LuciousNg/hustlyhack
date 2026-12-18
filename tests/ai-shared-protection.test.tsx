import assert from "node:assert/strict";
import { test } from "node:test";
import example from "../docs/verdict-http-example.json";
import { protectArenaRequest } from "../src/app/api/arena/protected-route";
import { arenaProtectionConfig, createArenaProtection, type ArenaProtection } from "../src/app/api/arena/protection";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { handleVerdict } from "../src/app/api/arena/verdict/handler";
import { validateApiErrorResponse, validateVerdictRequest, validateVerdictResponse } from "../src/contracts/arena-validation";
import { createAiProvider } from "../src/lib/ai/provider";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession } from "../src/lib/evaluation/engine";

const catalog = getChallengeRepository().listChallenges();
const checked = validateVerdictRequest(example.request, catalog);
assert.ok(checked.ok);
const completed = checked.value;
const defaults = arenaProtectionConfig({});
const upstashUrl = "https://test-counter.upstash.io";
const env = {
  VERCEL: "1", VERCEL_ENV: "production", AI_MODE: "live",
  AI_API_KEY: "synthetic-provider-secret", AI_PROVIDER: "gemini-native",
  AI_GEMINI_AUTH_MODE: "google-api-key", AI_BASE_URL: "https://generativelanguage.googleapis.com",
  AI_MODEL_FAST: "gemini-3.5-flash-lite", AI_MODEL_REASONING: "gemini-3.5-flash-lite",
  UPSTASH_REDIS_REST_URL: upstashUrl, UPSTASH_REDIS_REST_TOKEN: "synthetic-redis-secret",
  AI_SHARED_BUDGET_NAMESPACE: "test-installation", AI_SHARED_REQUESTS_PER_MINUTE: "60",
  AI_SHARED_PROVIDER_CALLS_PER_HOUR: "3",
};

type Settings = Readonly<Record<string, string | undefined>>;
type Bucket = "admission" | "provider";

function fakeStore(failure?: (bucket: Bucket) => Response | undefined) {
  const counters = new Map<string, { count: number; expires: number }>();
  let clock = 0;
  const commands: Bucket[] = [];

  const fetch: typeof globalThis.fetch = async (url, init) => {
    assert.equal(new URL(String(url)).origin, upstashUrl);
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer synthetic-redis-secret");
    assert.ok(init?.signal);
    const [command, script, count, key, limit, seconds] = JSON.parse(String(init?.body));
    assert.equal(command, "EVAL");
    assert.equal(count, "1");
    assert.match(script, /GET.*KEYS\[1\][\s\S]*SET.*EX[\s\S]*TTL[\s\S]*>= tonumber\(ARGV\[1\]\)[\s\S]*INCR/);
    assert.match(key, /^shadow-arena:test-installation:(admission|provider)$/);
    const bucket = key.endsWith(":admission") ? "admission" : "provider";
    assert.equal(Number(seconds), bucket === "admission" ? 60 : 3600);
    commands.push(bucket);
    // Interleave clients before simulating Redis's single-operation update.
    await Promise.resolve();
    const rejected = failure?.(bucket);
    if (rejected) return rejected;
    let counter = counters.get(key);
    if (!counter || counter.expires <= clock) {
      counter = { count: 0, expires: clock + Number(seconds) };
      counters.set(key, counter);
    }
    if (counter.count >= Number(limit)) return Response.json({ result: [0, counter.expires - clock] });
    counter.count++;
    return Response.json({ result: [1, 0] });
  };
  return { fetch, commands, advance: (seconds: number) => { clock += seconds; } };
}

function geminiOutput(value: unknown) {
  return Response.json({
    candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text: JSON.stringify(value) }] } }],
  });
}

function runQuestion(settings: Settings, resourceFetch: typeof fetch, protection: ArenaProtection, sessionId: string,
  upstream: (draft: unknown) => Response = geminiOutput) {
  const request = new Request("http://localhost/api/arena/question", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...completed, sessionId, turns: [] }),
  });
  return protectArenaRequest("question", (generate, requestId) => handleQuestion(request, (fixture) => createAiProvider({
    env: settings, resourceFetch, mock: { output: fixture() }, fetch: async () => upstream(fixture()),
    timing: { wait: async () => {}, random: () => 0 },
  }), generate, requestId), { protection, env: settings, resourceFetch });
}

async function assertError(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const raw = await response.text();
  const checked = validateApiErrorResponse(JSON.parse(raw));
  assert.ok(checked.ok);
  assert.equal(checked.value.error.code, code);
  assert.doesNotMatch(raw, /synthetic-redis-secret|synthetic-provider-secret|raw-store-error|authorization|stack/i);
}

test("concurrent sessions across independent process guards share one provider counter, including after a restart", async () => {
  const shared = fakeStore();
  let providerCalls = 0;
  const send = (draft: unknown) => { providerCalls++; return geminiOutput(draft); };
  const instances = [createArenaProtection(defaults), createArenaProtection(defaults)];
  const responses = await Promise.all(Array.from({ length: 8 }, (_, index) => (
    runQuestion(env, shared.fetch, instances[index % instances.length], `parallel-${index}`, send)
  )));
  assert.equal(responses.filter((response) => response.ok).length, 3);
  assert.equal(providerCalls, 3);
  for (const response of responses.filter((response) => !response.ok)) await assertError(response, 429, "RATE_LIMITED");

  await assertError(await runQuestion(env, shared.fetch, createArenaProtection(defaults), "after-restart", send), 429, "RATE_LIMITED");
  assert.equal(providerCalls, 3);
  shared.advance(3600);
  assert.equal((await runQuestion(env, shared.fetch, createArenaProtection(defaults), "next-hour", send)).status, 200);
  assert.equal(providerCalls, 4);
});

test("shared admission rejects across Arena routes before generation and keeps the v1 error envelope", async () => {
  const settings = { ...env, AI_SHARED_REQUESTS_PER_MINUTE: "1" };
  const shared = fakeStore();
  assert.equal((await runQuestion(settings, shared.fetch, createArenaProtection(defaults), "admit-one")).status, 200);
  const response = await protectArenaRequest("verdict", () => assert.fail("Verdict handler reached after admission denial"), {
    env: settings, resourceFetch: shared.fetch, protection: createArenaProtection(defaults),
  });
  assert.deepEqual(shared.commands, ["admission", "provider", "admission"]);
  assert.equal(response.headers.get("Retry-After"), "60");
  await assertError(response, 429, "RATE_LIMITED");
});

test("the same shared provider budget governs successful Verdict and subsequent question calls", async () => {
  const settings = { ...env, AI_SHARED_PROVIDER_CALLS_PER_HOUR: "1" };
  const shared = fakeStore();
  const request = new Request("http://localhost/api/arena/verdict", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(completed),
  });
  const response = await protectArenaRequest("verdict", (generate, requestId) =>
    handleVerdict(request, (input, state, id, control) =>
      evaluateSession(input, state, (draft) => createAiProvider({
        env: settings, resourceFetch: shared.fetch, fetch: async () => geminiOutput(draft()),
      }), id, control), generate, requestId), {
    env: settings, resourceFetch: shared.fetch, protection: createArenaProtection(defaults),
  });
  assert.equal(response.status, 200);
  assert.ok(validateVerdictResponse(await response.json(), completed, catalog).ok);
  await assertError(await runQuestion(settings, shared.fetch, createArenaProtection(defaults), "no-calls-left",
    () => assert.fail("Question exceeded the shared budget")), 429, "RATE_LIMITED");
});

test("a failed provider attempt remains charged and a retry consumes another unit or is denied", async () => {
  for (const limit of [1, 2]) {
    const settings = { ...env, AI_SHARED_PROVIDER_CALLS_PER_HOUR: String(limit), AI_MAX_RETRIES: "1" };
    const shared = fakeStore();
    let sent = 0;
    const result = await runQuestion(settings, shared.fetch, createArenaProtection(defaults), `retry-${limit}`, (draft) => (
      ++sent === 1 ? new Response("upstream unavailable", { status: 503 }) : geminiOutput(draft)
    ));
    if (limit === 1) await assertError(result, 429, "RATE_LIMITED");
    else assert.equal(result.status, 200);
    assert.equal(sent, limit);
    assert.deepEqual(shared.commands, ["admission", "provider", "provider"]);
    await assertError(await runQuestion(settings, shared.fetch, createArenaProtection(defaults), `spent-${limit}`,
      () => assert.fail("Failed provider attempt was refunded")), 429, "RATE_LIMITED");
  }
});

test("hosted live refuses missing configuration and shared-store failures without dispatch or leaking secrets", async () => {
  const denyNetwork: typeof fetch = async () => assert.fail("Unexpected network call");
  const denied = () => assert.fail("Provider dispatch was expected to be blocked");
  const missing = { ...env, AI_RESOURCE_PROTECTION: "local", UPSTASH_REDIS_REST_TOKEN: undefined };
  await assertError(await runQuestion(missing, denyNetwork, createArenaProtection(defaults), "missing-store", denied), 503, "AI_UNAVAILABLE");
  assert.throws(() => createAiProvider({ env: missing, fetch: denyNetwork, resourceFetch: denyNetwork }),
    { status: 503, code: "AI_UNAVAILABLE" });
  const failsAdmission: typeof fetch = async () => { throw new Error("raw-store-error synthetic-redis-secret"); };
  await assertError(await runQuestion(env, failsAdmission, createArenaProtection(defaults), "store-down", denied), 503, "AI_UNAVAILABLE");
  const failsDispatch = fakeStore((kind) => kind === "provider"
    ? Response.json({ error: "raw-store-error synthetic-redis-secret" }) : undefined);
  await assertError(await runQuestion(env, failsDispatch.fetch, createArenaProtection(defaults), "store-bad-reply", denied), 503, "AI_UNAVAILABLE");
  assert.deepEqual(failsDispatch.commands, ["admission", "provider"]);
});

test("mock needs neither secret nor Redis, and local live retains process-only protection", async () => {
  let storeCalls = 0;
  const noStore: typeof fetch = async () => { storeCalls++; throw new Error("Unexpected Redis call"); };
  const mock = await runQuestion({ AI_MODE: "mock", VERCEL: "1", VERCEL_ENV: "production" }, noStore,
    createArenaProtection(defaults), "credential-free", () => assert.fail("Mock called provider"));
  assert.equal(mock.status, 200);
  assert.equal((await mock.json()).mode, "mock");
  const local = { ...env, VERCEL: undefined, VERCEL_ENV: undefined, UPSTASH_REDIS_REST_TOKEN: undefined };
  const result = await runQuestion(local, noStore, createArenaProtection(defaults), "local-compat");
  assert.equal(result.status, 200);
  assert.equal((await result.json()).mode, "live");
  assert.equal(storeCalls, 0);
});
