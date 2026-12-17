import assert from "node:assert/strict";
import { test } from "node:test";
import examples from "../docs/api-examples.json";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { handleVerdict } from "../src/app/api/arena/verdict/handler";
import { GET as getChallenge } from "../src/app/api/challenges/[id]/route";
import { GET as listChallenges } from "../src/app/api/challenges/route";
import { LIMITS, PRACTICE_NOTICE, type VerdictRequest } from "../src/contracts/arena-api";
import {
  calculateWeightedTotal, validateQuestionResponse, validateVerdictRequest, validateVerdictResponse,
} from "../src/contracts/arena-validation";
import { evidenceDraft, type AiVerdictDraft } from "../src/lib/ai/evidence-resolution";
import { createAiProvider } from "../src/lib/ai/provider";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession, type EvaluationProviderFactory } from "../src/lib/evaluation/engine";

const origin = "http://localhost";
const catalog = getChallengeRepository().listChallenges();
const challenge = getChallengeRepository().findChallenge("campus-room-pilot")!;
const checked = validateVerdictRequest({ ...examples.verdictRequest, challengeId: challenge.id }, catalog);
assert.ok(checked.ok);
const completed = checked.value;

function post(path: string, body: string, contentType = "application/json") {
  return new Request(`${origin}/api/arena/${path}`, {
    method: "POST", headers: { "Content-Type": contentType }, body,
  });
}

const verdictRequest = (body: unknown = completed) => post("verdict", JSON.stringify(body));
const denyNetwork = async () => assert.fail("Mock must not attempt network access");
const mockEnv = { AI_MODE: "mock" };
const mockEvaluation: EvaluationProviderFactory = (fixture) => createAiProvider({
  env: mockEnv, mock: { output: fixture() }, fetch: denyNetwork,
});

async function expectError(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.match(response.headers.get("Content-Type") ?? "", /application\/json/);
  const body = await response.json();
  assert.deepEqual(body, { error: { code, message: body.error?.message } });
  assert.ok(typeof body.error.message === "string" && body.error.message.length > 0);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE|stack|Authorization/);
}

test("challenge GETs and four mock question responses reach a complete mock verdict without credentials", async () => {
  const listResponse = listChallenges(new Request(`${origin}/api/challenges`));
  const detailResponse = await getChallenge(new Request(`${origin}/api/challenges/${challenge.id}`), {
    params: Promise.resolve({ id: challenge.id }),
  });
  assert.equal(listResponse.status, 200);
  assert.equal(detailResponse.status, 200);
  const { challenges } = await listResponse.json();
  assert.deepEqual((await detailResponse.json()).challenge, challenges.find(({ id }: { id: string }) => id === challenge.id));

  const input: VerdictRequest = {
    sessionId: "verdict-api-demo", challengeId: challenge.id,
    submission: "We expect to reduce room conflicts by 50%.", turns: [],
  };
  const answers = [
    "We will measure successful bookings.",
    "We will compare completed requests with all requests.",
    "We would investigate changes in demand across weeks.",
    "We would switch to the manual room spreadsheet.",
  ];
  for (const [index, answer] of answers.entries()) {
    const response = await handleQuestion(post("question", JSON.stringify(input)), (fixture) => createAiProvider({
      env: mockEnv, mock: { output: fixture() }, fetch: denyNetwork,
    }));
    assert.equal(response.status, 200);
    const result = validateQuestionResponse(await response.json(), input, catalog);
    assert.ok(result.ok);
    assert.equal(result.value.mode, "mock");
    const { question } = result.value;
    assert.equal(question.turn, index + 1);
    if (index > 0) assert.equal(question.evidence.quote, answers[index - 1]);
    input.turns.push({ question, answer });
  }

  let evaluations = 0;
  const response = await handleVerdict(verdictRequest(input), (request, state) => {
    evaluations++;
    return evaluateSession(request, state, mockEvaluation);
  });
  assert.equal(evaluations, 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const result = validateVerdictResponse(await response.json(), input, catalog);
  assert.ok(result.ok);
  assert.equal(result.value.mode, "mock");
  const { verdict } = result.value;
  assert.equal(verdict.notice, PRACTICE_NOTICE);
  assert.match(verdict.limitations[0], /Simulated AI/);
  assert.deepEqual(verdict.criteria.map(({ criterionId }) => criterionId), challenge.rubric.criteria.map(({ id }) => id));
  assert.equal(verdict.totalScore, calculateWeightedTotal(challenge.rubric, verdict.criteria));
  assert.equal(verdict.totalScore, 0);
});

test("verdict rejects invalid transport, snapshots and client-owned controls before evaluation", async () => {
  const [first, second, ...rest] = completed.turns;
  const cases = [
    [post("verdict", "{"), 400, "INVALID_JSON"],
    [post("verdict", "{}", "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE"],
    [post("verdict", " ".repeat(LIMITS.bodyBytes + 1)), 413, "PAYLOAD_TOO_LARGE"],
    [verdictRequest({ ...completed, challengeId: "Invalid!" }), 400, "VALIDATION_ERROR"],
    [verdictRequest({ ...completed, challengeId: "unknown" }), 404, "CHALLENGE_NOT_FOUND"],
    [verdictRequest({ ...completed, turns: completed.turns.slice(0, 3) }), 409, "INVALID_SESSION_STATE"],
    [verdictRequest({ ...completed, submission: "x".repeat(LIMITS.submission + 1) }), 400, "VALIDATION_ERROR"],
    [verdictRequest({ ...completed, turns: [{ ...first, answer: "" }, second, ...rest] }), 400, "VALIDATION_ERROR"],
    [verdictRequest({ ...completed, turns: [second, first, ...rest] }), 400, "VALIDATION_ERROR"],
    [verdictRequest({ ...completed, turns: [{ ...first, question: { ...first.question, persona: "technical_judge" } }, second, ...rest] }), 400, "VALIDATION_ERROR"],
    ...Object.entries({ state: "examining", score: 100, rubric: challenge.rubric, systemPrompt: "PRIVATE", model: "PRIVATE", providerUrl: "PRIVATE" })
      .map(([key, value]) => [verdictRequest({ ...completed, [key]: value }), 400, "VALIDATION_ERROR"] as const),
  ] as const;
  let evaluations = 0;
  for (const [request, status, code] of cases) {
    await expectError(await handleVerdict(request, async () => {
      evaluations++;
      return assert.fail("Invalid request reached evaluation");
    }), status, code);
  }
  assert.equal(evaluations, 0);
});

const stubEnv = {
  AI_MODE: "live", AI_API_KEY: "PRIVATE-test-key", AI_BASE_URL: "https://provider.example/v1",
  AI_MODEL_FAST: "fast-stub", AI_MODEL_REASONING: "reasoning-stub",
};
const evidence = evidenceDraft(completed.turns[0].question.evidence);
const scoredDraft: AiVerdictDraft = {
  criteria: challenge.rubric.criteria.map(({ id }, index) => ({
    criterionId: id, score: [4, 3, 2][index], rationale: "The pilot size is explicit, but the plan still needs validation.",
    evidence: { kind: "observed", references: [evidence] },
  })),
  strengths: ["The submission gives a specific pilot size."],
  gaps: ["The submission does not establish a measured result."],
  confidence: "medium",
  limitations: ["Only the practice submission and answers were available."],
  highlights: [evidence],
  actions: challenge.rubric.criteria.map(({ id, name }, index) => ({
    priority: index + 1, criterionIds: [id], action: `Define a check for ${name}.`,
  })),
};

function upstreamOutput(output: unknown) {
  return Response.json({ choices: [{
    finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(output) },
  }] });
}

test("a stubbed reasoning call yields a nonzero API total matching deterministic scoring", async () => {
  let calls = 0;
  const response = await handleVerdict(verdictRequest(), (input, state) => evaluateSession(input, state, () => createAiProvider({
    env: stubEnv,
    fetch: async (_, init) => {
      calls++;
      assert.equal(JSON.parse(String(init?.body)).model, stubEnv.AI_MODEL_REASONING);
      return upstreamOutput(scoredDraft);
    },
  })));
  assert.equal(calls, 1);
  assert.equal(response.status, 200);
  const result = validateVerdictResponse(await response.json(), completed, catalog);
  assert.ok(result.ok);
  assert.equal(result.value.mode, "live");
  const { verdict } = result.value;
  assert.deepEqual(verdict.criteria.map(({ score }) => score), [4, 3, 2]);
  assert.equal(verdict.totalScore, calculateWeightedTotal(challenge.rubric, verdict.criteria));
  assert.equal(verdict.totalScore, 57);
});

test("invalid AI scores or evidence, rate limits and unavailable provider give safe errors without retry", async () => {
  for (const [upstream, status, code] of [
    [upstreamOutput({ ...scoredDraft, highlights: [{ ...evidence, quote: "PRIVATE fabricated" }] }), 502, "AI_OUTPUT_INVALID"],
    [upstreamOutput({ ...scoredDraft, criteria: [{ ...scoredDraft.criteria[0], score: 6 }, ...scoredDraft.criteria.slice(1)] }), 502, "AI_OUTPUT_INVALID"],
    [new Response("PRIVATE upstream quota data", { status: 429 }), 429, "RATE_LIMITED"],
    [new Response("PRIVATE upstream error data", { status: 503 }), 503, "AI_UNAVAILABLE"],
  ] as const) {
    let calls = 0;
    const response = await handleVerdict(verdictRequest(), (input, state) => evaluateSession(input, state, () => createAiProvider({
      env: stubEnv, fetch: async () => { calls++; return upstream; },
    })));
    await expectError(response, status, code);
    assert.equal(calls, 1);
  }
});

test("verdict maps timeout and unexpected errors to sanitized responses and checks the outgoing total", async () => {
  const timedOut = await handleVerdict(verdictRequest(), (input, state) => evaluateSession(input, state, () => createAiProvider({
    env: mockEnv, mock: { failure: "timeout" }, fetch: denyNetwork,
  })));
  await expectError(timedOut, 504, "AI_TIMEOUT");
  await expectError(await handleVerdict(verdictRequest(), async () => {
    throw new Error("PRIVATE internal diagnostic");
  }), 500, "INTERNAL_ERROR");
  await expectError(await handleVerdict(verdictRequest(), async (input, state) => {
    const result = await evaluateSession(input, state, mockEvaluation);
    assert.ok(result.ok);
    return { ok: true, value: { ...result.value, verdict: { ...result.value.verdict, totalScore: 100 } } };
  }), 502, "AI_OUTPUT_INVALID");
});
