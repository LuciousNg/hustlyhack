import assert from "node:assert/strict";
import { test } from "node:test";
import examples from "../docs/api-examples.json";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { handleVerdict } from "../src/app/api/arena/verdict/handler";
import type { QuestionRequest } from "../src/contracts/arena-api";
import { validateGeneratedQuestion, validateVerdictRequest } from "../src/contracts/arena-validation";
import { resolveQuestionEvidence } from "../src/lib/ai/evidence-resolution";
import { validationDiagnostics } from "../src/lib/ai/output-diagnostics";
import { questionOutputSchema } from "../src/lib/ai/output-schema";
import { createAiProvider } from "../src/lib/ai/provider";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession } from "../src/lib/evaluation/engine";

const env = {
  AI_MODE: "live", AI_PROVIDER: "gemini-native", AI_GEMINI_AUTH_MODE: "google-api-key",
  AI_BASE_URL: "https://generativelanguage.googleapis.com", AI_API_KEY: "PRIVATE_API_KEY",
  AI_MODEL_FAST: "gemini-3.5-flash-lite", AI_MODEL_REASONING: "gemini-3.8-flash",
};
const initial: QuestionRequest = {
  sessionId: "private-session-id", challengeId: "campus-room-pilot",
  submission: "🧪 Submitting PRIVATE_SUBMISSION for the pilot.", turns: [],
};
const corpus = getChallengeRepository().listChallenges();
const completed = validateVerdictRequest({ ...examples.verdictRequest, challengeId: initial.challengeId }, corpus);
assert.ok(completed.ok);

function post(route: string, input: QuestionRequest) {
  return new Request(`http://localhost/api/arena/${route}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
  });
}

function envelope(text: string) {
  return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text }] } }] });
}

const liveStub = (output: unknown) => createAiProvider({ env, fetch: async () => envelope(JSON.stringify(output)) });

async function expectOutputError(response: Response) {
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: { code: "AI_OUTPUT_INVALID", message: "AI service returned invalid structured output." },
  });
}

function logs(calls: readonly { arguments: readonly unknown[] }[]) {
  const serialized = calls.map(({ arguments: args }) => String(args[0])).join("\n");
  assert.doesNotMatch(serialized, /private|authorization|bearer|api\.googleapis|campus-room-pilot|20 volunteers/i);
  return serialized.split("\n").map((line) => JSON.parse(line));
}

test("question diagnostics identify wrong persona and turn, missing fields, and unknown fields", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const [overrides, category, path] of [
    [{ persona: "skeptic" }, "PERSONA_MISMATCH", "question.persona"],
    [{ turn: 3 }, "TURN_MISMATCH", "question.turn"],
    [{ intent: undefined }, "REQUIRED_FIELD_MISSING", "question.intent"],
    [{ intent: 42 }, "FIELD_TYPE_INVALID", "question.intent"],
    [{ PRIVATE_FIELD: "PRIVATE_VALUE" }, "OUTPUT_SCHEMA_MISMATCH", "question"],
  ] as const) {
    await expectOutputError(await handleQuestion(post("question", initial), (fixture) => liveStub({ ...fixture(), ...overrides })));
    const [provider, route] = logs(log.mock.calls.slice(-2));
    assert.equal(provider.event, "ai_provider_request");
    assert.equal(provider.provider, "gemini-native");
    assert.equal(provider.model, env.AI_MODEL_FAST);
    assert.equal(provider.purpose, "fast");
    assert.equal(provider.task, "question");
    assert.equal(provider.turn, 1);
    assert.equal(provider.upstreamStatus, 200);
    assert.match(provider.requestId, /^[a-f0-9-]{36}$/);
    assert.equal(route.requestId, provider.requestId);
    assert.equal(route.status, 502);
    assert.equal(provider.outputValidation[0].category, category);
    assert.equal(provider.outputValidation[0].path, path);
  }
});

test("question diagnostics distinguish absent and ambiguous quotes and missing answer references", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const quote = "PRIVATE_SUBMISSION";
  const start = initial.submission.indexOf(quote);
  const end = start + quote.length;
  const schema = questionOutputSchema(1);
  assert.ok("type" in schema && schema.type === "object");
  const projectedEvidence = schema.properties.evidence;
  assert.ok("type" in projectedEvidence && projectedEvidence.type === "object");
  assert.deepEqual(projectedEvidence.required, ["source", "quote"]);
  for (const [input, evidence, category, rule, path] of [
    [initial, { source: "submission", quote: "PRIVATE_FABRICATED" }, "EVIDENCE_QUOTE_NOT_FOUND", "evidence_quote", "question.evidence.quote"],
    [{ ...initial, submission: initial.submission.repeat(2) }, { source: "submission", quote }, "EVIDENCE_QUOTE_AMBIGUOUS", "evidence_quote_ambiguous", "question.evidence.quote"],
    [initial, { source: "answer", turn: 1, quote }, "EVIDENCE_REFERENCE_INVALID", "evidence_reference", "question.evidence.turn"],
  ] as const) {
    await expectOutputError(await handleQuestion(post("question", input), (fixture) => liveStub({ ...fixture(), evidence })));
    const [provider] = logs(log.mock.calls.slice(-2));
    assert.deepEqual(provider.outputValidation, [{ stage: "domain_validation", category, rule, path }]);
  }
  const good = await handleQuestion(post("question", initial), (fixture) => liveStub({
    ...fixture(), evidence: { source: "submission", quote },
  }));
  assert.equal(good.status, 200);
  const { question } = await good.json();
  assert.deepEqual(question.evidence, { source: "submission", start, end, quote });
  // An offset counted in code points is still invalid at the public boundary.
  const wrong = validateGeneratedQuestion({ ...question, evidence: { ...question.evidence, start: start - 1, end: end - 1 } }, initial);
  assert.ok(!wrong.ok);
  assert.equal(wrong.issues[0].rule, "evidence_utf16_offset");
});

test("War Room rejects a grounded reference to an older answer and logs the latest-answer rule", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const input = { ...completed.value, turns: completed.value.turns.slice(0, 2) };
  const quote = input.turns[0].answer;
  await expectOutputError(await handleQuestion(post("question", input), (fixture) => {
    const output = { ...fixture(), followUpToTurn: 1, evidence: { source: "answer", turn: 1, quote } };
    const resolved = resolveQuestionEvidence(output, input);
    assert.ok(resolved.ok && validateGeneratedQuestion(resolved.value, input).ok);
    return liveStub(output);
  }));
  const [provider] = logs(log.mock.calls);
  assert.equal(provider.turn, 3);
  assert.deepEqual(provider.outputValidation, [{
    stage: "domain_validation", category: "FOLLOW_UP_REFERENCE_INVALID", rule: "latest_answer", path: "question.evidence",
  }]);
});

test("verdict diagnostics distinguish canonical rubric coverage from a score outside its criterion scale", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const input = completed.value;
  for (const [overrides, category, rule, path] of [
    [{ criterionId: "private-rubric-id" }, "RUBRIC_CRITERION_INVALID", "criterion_coverage", "verdict.criteria"],
    [{ score: 6 }, "SCORE_OUT_OF_RANGE", "criterion_score", "verdict.criteria.0.score"],
  ] as const) {
    let id: string | undefined;
    await expectOutputError(await handleVerdict(post("verdict", input), (snapshot, state, requestId) => {
      id = requestId;
      return evaluateSession(snapshot, state, (fixture) => {
        const draft = fixture();
        const [first, ...rest] = draft.criteria;
        return liveStub({ ...draft, criteria: [{ ...first, ...overrides }, ...rest] });
      }, requestId);
    }));
    const [provider] = logs(log.mock.calls.slice(-1));
    assert.equal(provider.requestId, id);
    assert.equal(provider.task, "verdict");
    assert.equal(provider.model, env.AI_MODEL_REASONING);
    assert.equal(provider.purpose, "reasoning");
    assert.deepEqual(provider.outputValidation, [{ stage: "domain_validation", category, rule, path }]);
  }
});

test("verdict response identity failures correlate with the provider and preserve the v1 envelope", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  await expectOutputError(await handleVerdict(post("verdict", completed.value), async (input, state, requestId) => {
    const result = await evaluateSession(input, state, (fixture) => liveStub(fixture()), requestId);
    assert.ok(result.ok);
    return { ok: true, value: { ...result.value, sessionId: "private-other-session", challengeId: "private-other-challenge" } };
  }));
  const [provider, response] = logs(log.mock.calls);
  assert.equal(response.requestId, provider.requestId);
  assert.equal(response.event, "arena_verdict_response");
  assert.deepEqual(response.outputValidation, [
    { stage: "response_envelope", category: "SESSION_ID_MISMATCH", rule: "session_identity", path: "sessionId" },
    { stage: "response_envelope", category: "CHALLENGE_ID_MISMATCH", rule: "challenge_identity", path: "challengeId" },
  ]);
});

test("provider logs distinguish invalid wire JSON, native envelope, generated JSON and upstream failure", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  for (const [stub, status, stage, category] of [
    [() => new Response("PRIVATE_INVALID_WIRE_JSON"), 502, "provider_json", "JSON_INVALID"],
    [() => Response.json({ candidates: [] }), 502, "provider_envelope", "PROVIDER_ENVELOPE_INVALID"],
    [() => Response.json({ candidates: [], promptFeedback: { blockReason: "SAFETY" } }), 502, "provider_envelope", "PROVIDER_OUTPUT_BLOCKED"],
    [() => Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] }), 502, "provider_envelope", "PROVIDER_OUTPUT_TRUNCATED"],
    [() => envelope("PRIVATE_INVALID_GENERATED_JSON"), 502, "output_json", "JSON_INVALID"],
    [() => new Response("PRIVATE_UPSTREAM_UNAVAILABLE", { status: 503 }), 503, undefined, undefined],
  ] as const) {
    let calls = 0;
    const response = await handleQuestion(post("question", initial), () => createAiProvider({
      env, fetch: async () => { calls++; return stub(); },
    }));
    assert.equal(calls, 1);
    if (status === 502) await expectOutputError(response);
    else assert.equal(response.status, status);
    const [provider] = logs(log.mock.calls.slice(-2));
    assert.equal(provider.outputValidation?.[0].stage, stage);
    assert.equal(provider.outputValidation?.[0].category, category);
  }
});

test("diagnostic projection omits unrecognized paths and messages and limits the number of entries", () => {
  const issues = Array.from({ length: 20 }, () => ({
    rule: "field_type" as const, path: "verdict.criteria.0.PRIVATE_FIELD", message: "PRIVATE_MESSAGE",
  }));
  const diagnostics = validationDiagnostics(issues);
  assert.equal(diagnostics.length, 8);
  assert.deepEqual(diagnostics[0], { stage: "output_shape", category: "FIELD_TYPE_INVALID", rule: "field_type" });
  assert.doesNotMatch(JSON.stringify(diagnostics), /PRIVATE/);
});
