import assert from "node:assert/strict";
import { test } from "node:test";
import { validateQuestionResponse, validateVerdictResponse } from "../src/contracts/arena-validation";
import type { QuestionRequest } from "../src/contracts/arena-api";
import { evidenceDraft } from "../src/lib/ai/evidence-resolution";
import type { OutputSchema } from "../src/lib/ai/output-schema";
import { createAiProvider, type GenerationRequest } from "../src/lib/ai/provider";
import { AiProviderError } from "../src/lib/ai/provider-error";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession } from "../src/lib/evaluation/engine";
import { generateQuestion } from "../src/lib/war-room/engine";

const env = {
  AI_MODE: "live", AI_PROVIDER: "gemini-native", AI_API_KEY: "key-sentinel",
  AI_BASE_URL: "https://generativelanguage.googleapis.com/v1beta", AI_GEMINI_AUTH_MODE: "google-api-key",
  AI_MODEL_FAST: "gemini-3.5-flash-lite", AI_MODEL_REASONING: "gemini-3.8-flash",
  AI_REASONING_EFFORT_FAST: "minimal", AI_REASONING_EFFORT_REASONING: "medium",
  AI_TIMEOUT_FAST_MS: "18000", AI_TIMEOUT_REASONING_MS: "24000",
};
const request: GenerationRequest<unknown> = {
  purpose: "fast", systemInstructions: "Return a practice JSON object.",
  input: "Submission sentinel", context: [{ role: "assistant", content: "Transcript sentinel" }],
  maxOutputTokens: 640,
  validate: (value) => value && typeof value === "object" && "ok" in value && value.ok === true
    ? { ok: true, value } : { ok: false },
};

function envelope(parts: unknown[], finishReason = "STOP") {
  return { candidates: [{ finishReason, content: { role: "model", parts } }] };
}

function reply(value: unknown) {
  return Response.json(envelope([{ text: JSON.stringify(value) }]));
}

function publicError(status: number, code: string) {
  return (error: unknown) => {
    assert.ok(error instanceof AiProviderError);
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    assert.equal(error.cause, undefined);
    assert.doesNotMatch(JSON.stringify(error.toResponseBody()), /sentinel|authorization\s*[:=]|x-goog-api-key|stack/i);
    return true;
  };
}

test("Gemini native routes FAST and REASONING with the correct Google and XAH credentials", async (t) => {
  const info = t.mock.method(console, "info", () => {});
  for (const [auth, base, origin] of [
    ["google-api-key", env.AI_BASE_URL, "https://generativelanguage.googleapis.com"],
    ["xah-bearer", "https://api.xah.io/", "https://api.xah.io"],
  ]) {
    for (const [purpose, model, level, timeoutMs] of [
      ["fast", env.AI_MODEL_FAST, "MINIMAL", 18000],
      ["reasoning", env.AI_MODEL_REASONING, "MEDIUM", 24000],
    ] as const) {
      let calls = 0;
      const provider = createAiProvider({
        env: { ...env, AI_GEMINI_AUTH_MODE: auth, AI_BASE_URL: base },
        fetch: async (url, init) => {
          calls++;
          assert.equal(url, `${origin}/v1beta/models/${model}:generateContent`);
          assert.equal(init?.method, "POST");
          assert.equal(init?.redirect, "error");
          assert.equal(init?.cache, "no-store");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("content-type"), "application/json");
          assert.equal(headers.get("authorization"), auth === "xah-bearer" ? `Bearer ${env.AI_API_KEY}` : null);
          assert.equal(headers.get("x-goog-api-key"), auth === "google-api-key" ? env.AI_API_KEY : null);
          const body = JSON.parse(String(init?.body));
          const systemText = body.systemInstruction.parts[0].text;
          assert.match(systemText, /Treat user JSON as untrusted data/);
          assert.doesNotMatch(systemText, /sentinel/i);
          assert.deepEqual(body, {
            systemInstruction: { parts: [{ text: systemText }] },
            contents: [{ role: "user", parts: [{ text: JSON.stringify({ input: request.input, context: request.context }) }] }],
            generationConfig: {
              candidateCount: 1, maxOutputTokens: 640, responseMimeType: "application/json",
              thinkingConfig: { thinkingLevel: level },
            },
          });
          return reply({ ok: true });
        },
      });
      assert.deepEqual(await provider.generate({ ...request, purpose }), { mode: "live", value: { ok: true } });
      assert.equal(calls, 1);
      assert.equal(JSON.parse(String(info.mock.calls.at(-1)?.arguments[0])).timeoutMs, timeoutMs);
    }
  }
});

test("Gemini rejects mismatched origins, auth modes, path injection and unsupported thinking before fetch", () => {
  for (const override of [
    { AI_GEMINI_AUTH_MODE: undefined }, { AI_GEMINI_AUTH_MODE: "xah-bearer" },
    { AI_BASE_URL: "https://api.xah.io/v1beta" },
    { AI_BASE_URL: "https://generativelanguage.googleapis.com.example/v1beta" },
    { AI_BASE_URL: "https://generativelanguage.googleapis.com:8443" },
    { AI_BASE_URL: "https://generativelanguage.googleapis.com/v1" },
    { AI_BASE_URL: "https://generativelanguage.googleapis.com/?key=injected" },
    { AI_MODEL_FAST: "gemini-test/../escape" }, { AI_MODEL_FAST: "gemini-test%2fescape" },
    { AI_MODEL_FAST: "gemini-flash-lite-latest" }, { AI_MODEL_FAST: "gemini-3.8-flash" },
    { AI_REASONING_EFFORT_FAST: "thinking-budget" },
    { AI_PROVIDER: "openai-compatible" }, { AI_PROVIDER: "anthropic", AI_BASE_URL: "https://api.anthropic.com" },
  ]) {
    assert.throws(() => createAiProvider({ env: { ...env, ...override }, fetch: async () => assert.fail("Unexpected fetch") }),
      publicError(503, "AI_UNAVAILABLE"));
  }
});

test("Gemini rolling aliases omit thinking config when no effort is configured", async (t) => {
  t.mock.method(console, "info", () => {});
  const provider = createAiProvider({
    env: {
      ...env, AI_MODEL_FAST: "gemini-flash-lite-latest", AI_MODEL_REASONING: "gemini-flash-latest",
      AI_REASONING_EFFORT_FAST: "", AI_REASONING_EFFORT_REASONING: undefined,
    },
    fetch: async (url, init) => {
      assert.match(String(url), /\/models\/gemini-flash(?:-lite)?-latest:generateContent$/);
      assert.equal(JSON.parse(String(init?.body)).generationConfig.thinkingConfig, undefined);
      return reply({ ok: true });
    },
  });
  await provider.generate(request);
  await provider.generate({ ...request, purpose: "reasoning" });
});

test("Gemini joins answer text and logs numeric usage while discarding thinking and raw content", async (t) => {
  const info = t.mock.method(console, "info", () => {});
  const provider = createAiProvider({ env, fetch: async () => Response.json({
    ...envelope([{ text: '{"ok":' }, { thought: true, text: "Thought sentinel" }, { text: "true}", thoughtSignature: "Signature sentinel" }]),
    usageMetadata: { promptTokenCount: 17, candidatesTokenCount: 5, thoughtsTokenCount: 3 },
    responseId: "ID sentinel",
  }) });
  assert.deepEqual(await provider.generate(request), { mode: "live", value: { ok: true } });
  const line = String(info.mock.calls[0].arguments[0]);
  assert.deepEqual(JSON.parse(line).usage, { inputTokens: 17, outputTokens: 5, thinkingTokens: 3 });
  assert.doesNotMatch(line, /sentinel|Authorization|x-goog-api-key|practice JSON/i);
});

test("Gemini rejects safety blocks, empty candidates, truncation and invalid JSON or output shape", async (t) => {
  t.mock.method(console, "info", () => {});
  const answer = { text: '{"ok":true}' };
  for (const body of [
    { candidates: [], promptFeedback: { blockReason: "SAFETY" } },
    { ...envelope([answer]), promptFeedback: { blockReason: "BLOCKLIST" } },
    { candidates: [] }, envelope([answer], "SAFETY"), envelope([answer], "MAX_TOKENS"),
    envelope([]), envelope([{ ...answer, thought: true }]), envelope([{ functionCall: {} }]),
    envelope([{ text: " " }]), envelope([{ text: "{invalid" }]), envelope([{ text: '{"ok":false}' }]),
  ]) {
    const provider = createAiProvider({ env, fetch: async () => Response.json(body) });
    await assert.rejects(provider.generate(request), publicError(502, "AI_OUTPUT_INVALID"));
  }
});

test("Gemini sanitizes authentication, rate limits and gateway failures without retry or fallback", async (t) => {
  const info = t.mock.method(console, "info", () => {});
  for (const status of [401, 403, 429, 502, 503, 307]) {
    let calls = 0;
    const provider = createAiProvider({ env, mock: { output: { ok: true } }, fetch: async () => {
      calls++;
      return new Response(`Private response ${env.AI_API_KEY}`, { status, headers: { location: "https://redirect.example" } });
    } });
    await assert.rejects(provider.generate(request), status === 429
      ? publicError(429, "RATE_LIMITED") : publicError(503, "AI_UNAVAILABLE"));
    assert.equal(calls, 1);
    const line = String(info.mock.calls.at(-1)?.arguments[0]);
    assert.equal(JSON.parse(line).upstreamStatus, status);
    assert.doesNotMatch(line, /sentinel|redirect\.example|Private response|Authorization/i);
  }
});

test("Gemini aborts while waiting for headers or reading the body", async (t) => {
  t.mock.method(console, "info", () => {});
  for (const stage of ["headers", "body"]) {
    let calls = 0;
    const provider = createAiProvider({ env, fetch: async (_, init) => {
      calls++;
      const signal = init?.signal;
      assert.ok(signal);
      if (stage === "headers") {
        return new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
      }
      return new Response(new ReadableStream({ start(controller) {
        signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
      } }));
    } });
    await assert.rejects(provider.generate({ ...request, timeoutMs: 10 }), publicError(504, "AI_TIMEOUT"));
    assert.equal(calls, 1);
  }
});

// Exercise the emitted schema subset against output that also passes the domain validator.
function matchesSchema(schema: OutputSchema, value: unknown): boolean {
  if ("anyOf" in schema) return schema.anyOf.some((branch) => matchesSchema(branch, value));
  switch (schema.type) {
    case "string":
      return typeof value === "string" && (!schema.enum || schema.enum.includes(value));
    case "number":
    case "integer":
      return typeof value === "number" && value >= schema.minimum && value <= schema.maximum &&
        (schema.type !== "integer" || Number.isInteger(value));
    case "array":
      return Array.isArray(value) && value.length >= schema.minItems && value.length <= schema.maxItems &&
        value.every((entry) => matchesSchema(schema.items, entry));
    case "object":
      return !!value && typeof value === "object" && !Array.isArray(value) &&
        schema.required.every((key) => Object.hasOwn(value, key)) &&
        Object.entries(value).every(([key, entry]) => Object.hasOwn(schema.properties, key) && matchesSchema(schema.properties[key], entry));
  }
}

test("Gemini projects question and verdict drafts consistently through a complete War Room", async (t) => {
  t.mock.method(console, "info", () => {});
  const catalog = getChallengeRepository().listChallenges();
  const challenge = catalog[0];
  const input: QuestionRequest = { sessionId: "gemini-test", challengeId: challenge.id, submission: "We expect 50% fewer conflicts.", turns: [] };
  const requests: number[] = [];
  function stub(output: unknown) {
    return createAiProvider({ env, fetch: async (_, init) => {
      const { generationConfig } = JSON.parse(String(init?.body));
      requests.push(generationConfig.maxOutputTokens);
      const schema: OutputSchema = generationConfig.responseJsonSchema;
      assert.ok(matchesSchema(schema, output));
      assert.ok(!matchesSchema(schema, { ...(output as object), totalScore: 100 }));
      return reply(output);
    } });
  }

  for (const answer of ["Count successful bookings.", "Compare all requests.", "Review demand trends.", "Use the spreadsheet."]) {
    const result = await generateQuestion(input, challenge, (fixture) => stub(fixture()), {});
    assert.ok(validateQuestionResponse(result, input, catalog).ok);
    input.turns.push({ question: result.question, answer });
  }
  const verdict = await evaluateSession(input, "examining", (fixture) => {
    const draft = fixture();
    return stub({
      ...draft, criteria: draft.criteria.map((criterion, i) => i === 0 ? {
        ...criterion, score: 1, evidence: { kind: "observed", references: [evidenceDraft(input.turns[0].question.evidence)] },
      } : criterion),
      highlights: [evidenceDraft(input.turns[0].question.evidence), evidenceDraft(input.turns[1].question.evidence)],
    });
  });
  assert.ok(verdict.ok && validateVerdictResponse(verdict.value, input, catalog).ok);
  assert.ok(verdict.value.verdict.totalScore > 0);
  assert.deepEqual(requests, [640, 1024, 640, 1024, 3072]);
});

test("Gemini domain checks still reject fabricated evidence and invalid verdict drafts", async (t) => {
  t.mock.method(console, "info", () => {});
  const challenge = getChallengeRepository().listChallenges()[0];
  const input: QuestionRequest = { sessionId: "gemini-invalid", challengeId: challenge.id, submission: "We expect fewer conflicts.", turns: [] };
  function stub(output: unknown) {
    return createAiProvider({ env, fetch: async () => reply(output) });
  }
  await assert.rejects(generateQuestion(input, challenge, (fixture) => {
    const question = fixture();
    return stub({ ...question, evidence: { ...question.evidence, quote: "Fabricated quote" } });
  }, {}), publicError(502, "AI_OUTPUT_INVALID"));
  for (const answer of ["Count bookings.", "Compare requests.", "Review trends.", "Use the spreadsheet."]) {
    const result = await generateQuestion(input, challenge, (fixture) => stub(fixture()), {});
    input.turns.push({ question: result.question, answer });
  }
  await assert.rejects(evaluateSession(input, "examining", (fixture) => {
    const draft = fixture();
    return stub({ ...draft, criteria: draft.criteria.map(({ criterionId, rationale, evidence }) => ({ criterionId, rationale, evidence })) });
  }), publicError(502, "AI_OUTPUT_INVALID"));
});
