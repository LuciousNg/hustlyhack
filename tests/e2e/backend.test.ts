import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import capture from "../../docs/verdict-http-example.json";
import { ERROR_STATUS, LIMITS, PRACTICE_NOTICE, TURN_PERSONAS, type ApiErrorCode, type QuestionRequest } from "../../src/contracts/arena-api";
import {
  validateApiErrorResponse, validateChallengeResponse, validateChallengesResponse, validateQuestionRequest,
  validateQuestionResponse, validateVerdictRequest, validateVerdictResponse, type ValidationResult,
} from "../../src/contracts/arena-validation";
import type { EvidenceReference } from "../../src/types/arena";
import { startMockServer } from "./production-server";

const CHALLENGE_ID = "campus-room-pilot";
const suite = { timeout: 45_000 };
type RequestApi = Awaited<ReturnType<typeof startMockServer>>;
type AiEndpoint = "question" | "verdict";

function valueOf<T>(result: ValidationResult<T>, label: string): T {
  if (!result.ok) assert.fail(`${label}: ${result.code} ${JSON.stringify(result.issues)}`);
  return result.value;
}

async function json(response: Response, status: number, label: string): Promise<unknown> {
  assert.equal(response.status, status, label);
  assert.match(response.headers.get("Content-Type") ?? "", /^application\/json(?:;|$)/, label);
  return response.json();
}

function aiHeaders(response: Response) {
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const id = response.headers.get("X-Request-ID") ?? "";
  assert.match(id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  return id;
}

function post(request: RequestApi, endpoint: AiEndpoint, body: unknown, headers: Record<string, string> = {}) {
  return request(`/api/arena/${endpoint}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  });
}

async function expectError(response: Response, code: ApiErrorCode, label: string, ai = true) {
  const data = await json(response, ERROR_STATUS[code], label);
  const { error } = valueOf(validateApiErrorResponse(data), label);
  assert.equal(error.code, code, label);
  assert.doesNotMatch(JSON.stringify(data), /BE08-PRIVATE-MARKER|Authorization|AI_API_KEY|\bStack(?:trace)?\b|\\n\s+at\s/i, label);
  if (ai) aiHeaders(response);
  if (code === "RATE_LIMITED") {
    assert.ok(error.retryAfterSeconds && error.retryAfterSeconds <= 60, label);
    assert.equal(response.headers.get("Retry-After"), String(error.retryAfterSeconds), label);
  }
  return error;
}

async function challengeDetail(request: RequestApi) {
  const data = await json(await request(`/api/challenges/${CHALLENGE_ID}`), 200, "challenge detail");
  return valueOf(validateChallengeResponse(data, CHALLENGE_ID), "challenge detail v1").challenge;
}

function assertEvidence(evidence: EvidenceReference, input: QuestionRequest) {
  const source = evidence.source === "submission" ? input.submission : input.turns[evidence.turn - 1]?.answer;
  assert.ok(source !== undefined, "evidence must refer to an available source");
  assert.ok(evidence.start >= 0 && evidence.end > evidence.start && evidence.end <= source.length);
  assert.equal(source.slice(evidence.start, evidence.end), evidence.quote);
}

test("production build gives both Arena Node.js routes a 120-second function duration", async () => {
  const config = JSON.parse(await readFile(".next/server/functions-config-manifest.json", "utf8"));
  const edge = JSON.parse(await readFile(".next/server/middleware-manifest.json", "utf8"));
  for (const path of ["/api/arena/question", "/api/arena/verdict"]) {
    assert.equal(config.functions[path]?.maxDuration, 120, path);
    assert.ok(!Object.hasOwn(edge.functions, path), path);
  }
});

test("production health serves a minimal uncached liveness response without AI credentials", suite, async (t) => {
  const request = await startMockServer(t);
  const response = await request("/api/health");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await json(response, 200, "health"), { status: "ok" });
});

test("production mock HTTP completes catalog, four War Room turns and the scored verdict", suite, async (t) => {
  const request = await startMockServer(t);
  const listed = await json(await request("/api/challenges"), 200, "challenge list");
  const { challenges } = valueOf(validateChallengesResponse(listed), "challenge list v1");
  const challenge = await challengeDetail(request);
  assert.deepEqual(challenges.find(({ id }) => id === CHALLENGE_ID), challenge);

  const submission = [
    "  🧪 Pilot a booking queue for six clubs sharing three rooms, using synthetic schedules and aggregate counts.",
    "Keep one volunteer and one developer inside their 12-hour budgets and retain the spreadsheet as a fallback.",
    "Compare manual conflicts per submitted request against the synthetic baseline of eight out of 40.",
    "Continue only if the conflict rate falls to 10% or less without adding volunteer workload.",
  ].join(" ");
  const input: QuestionRequest = { sessionId: "be08-utf16-session", challengeId: challenge.id, submission, turns: [] };
  const answers = [
    "  📊 We count conflicts that required manual resolution and divide by all requests, including abandoned retries.",
    "Compare the same rooms across both weeks and report the counts with each rate.",
    "If the rate drops but the volunteer workload grows, stop the pilot and document why.",
    "Fall back to the read-only calendar and reconcile queued requests in the volunteer spreadsheet.",
  ];

  const requestIds = new Set<string>();
  for (const [index, answer] of answers.entries()) {
    const label = `War Room turn ${index + 1}`;
    const checked = valueOf(validateQuestionRequest(input, challenges), `${label} request v1`);
    const response = await post(request, "question", checked);
    const result = valueOf(validateQuestionResponse(await json(response, 200, label), checked, challenges), `${label} response v1`);
    requestIds.add(aiHeaders(response));
    assert.equal(result.sessionId, input.sessionId);
    assert.equal(result.challengeId, input.challengeId);
    assert.equal(result.mode, "mock");
    assert.equal(result.question.turn, index + 1);
    assert.equal(result.question.persona, TURN_PERSONAS[index]);
    assert.equal(result.question.followUpToTurn, index === 0 ? undefined : index);
    const evidence = result.question.evidence;
    if (index === 0) {
      assert.equal(evidence.source, "submission");
    } else {
      assert.equal(evidence.source, "answer");
      assert.equal(evidence.turn, index);
    }
    assertEvidence(evidence, input);
    if (index < 2) {
      assert.equal(evidence.start, 2);
      assert.match(evidence.quote, index === 0 ? /^🧪/u : /^📊/u);
      assert.ok(evidence.end - evidence.start > Array.from(evidence.quote).length, "the quote spans a UTF-16 surrogate pair");
    }
    input.turns.push({ question: result.question, answer });
  }

  const checked = valueOf(validateVerdictRequest(input, challenges), "verdict request v1");
  const response = await post(request, "verdict", checked);
  const result = valueOf(validateVerdictResponse(await json(response, 200, "final verdict"), checked, challenges), "verdict response v1");
  requestIds.add(aiHeaders(response));
  assert.equal(requestIds.size, 5);
  assert.equal(result.sessionId, input.sessionId);
  assert.equal(result.challengeId, input.challengeId);
  assert.equal(result.mode, "mock");

  const { criteria, highlights, actions, limitations, notice, totalScore } = result.verdict;
  const scores = new Map(criteria.map((criterion) => [criterion.criterionId, criterion]));
  assert.equal(scores.size, challenge.rubric.criteria.length);
  assert.equal(criteria.length, scores.size);
  assert.equal(challenge.rubric.criteria.reduce((sum, criterion) => sum + criterion.weight, 0), 100);
  const weighted = challenge.rubric.criteria.reduce((sum, rubric) => {
    const criterion = scores.get(rubric.id);
    assert.ok(criterion && Number.isFinite(criterion.score));
    assert.equal(criterion.score, rubric.scale.min);
    assert.equal(criterion.evidence.kind, "missing");
    return sum + rubric.weight * criterion.score / rubric.scale.max;
  }, 0);
  assert.equal(totalScore, Number(weighted.toFixed(2)));
  assert.equal(totalScore, 0);
  for (const evidence of highlights) assertEvidence(evidence, input);
  assert.ok(actions.length >= 3 && actions.length <= 5);
  for (const [index, action] of actions.entries()) {
    assert.equal(action.priority, index + 1);
    assert.ok(action.criterionIds.every((id) => scores.has(id)));
  }
  assert.equal(notice, PRACTICE_NOTICE);
  assert.ok(limitations.some((limitation) => limitation.includes("Simulated AI")));
});

test("production HTTP rejects invalid challenge IDs, transcripts, session states and client scores", suite, async (t) => {
  const request = await startMockServer(t);
  await expectError(await request("/api/challenges/missing-practice-challenge"), "CHALLENGE_NOT_FOUND", "unknown challenge", false);
  await expectError(await request("/api/challenges/INVALID_ID"), "VALIDATION_ERROR", "malformed challenge ID", false);
  const challenge = await challengeDetail(request);
  const completed = valueOf(validateVerdictRequest(capture.request, [challenge]), "published four-turn fixture");
  const [first, second, third] = completed.turns;
  const initial = { ...completed, turns: [] };
  const shifted = { ...first.question.evidence, start: first.question.evidence.start + 1 };
  const wrongQuote = { ...first.question.evidence, quote: "BE08-PRIVATE-MARKER" };

  const cases: { endpoint: AiEndpoint; label: string; body: unknown; code: ApiErrorCode }[] = [
    { endpoint: "question", label: "blank submission", body: { ...initial, submission: "  " }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "long submission", body: { ...initial, submission: "x".repeat(LIMITS.submission + 1) }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "invalid session ID", body: { ...initial, sessionId: "Invalid session" }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "blank answer", body: { ...initial, turns: [{ ...first, answer: "" }] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "wrong turn order", body: { ...initial, turns: [second, first] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "unknown persona", body: { ...initial, turns: [{ ...first, question: { ...first.question, persona: "teacher" } }] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "wrong canonical persona", body: { ...initial, turns: [{ ...first, question: { ...first.question, persona: "skeptic" } }] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "invented quote", body: { ...initial, turns: [{ ...first, question: { ...first.question, evidence: wrongQuote } }] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "wrong evidence offsets", body: { ...initial, turns: [{ ...first, question: { ...first.question, evidence: shifted } }] }, code: "VALIDATION_ERROR" },
    { endpoint: "question", label: "fifth question", body: completed, code: "INVALID_SESSION_STATE" },
    { endpoint: "verdict", label: "three answers", body: { ...completed, turns: [first, second, third] }, code: "INVALID_SESSION_STATE" },
    { endpoint: "verdict", label: "invalid transcript", body: { ...completed, turns: [second, first, ...completed.turns.slice(2)] }, code: "VALIDATION_ERROR" },
    { endpoint: "verdict", label: "five answers", body: { ...completed, turns: [...completed.turns, first] }, code: "VALIDATION_ERROR" },
    { endpoint: "verdict", label: "unknown challenge", body: { ...completed, challengeId: "missing-practice-challenge" }, code: "CHALLENGE_NOT_FOUND" },
    { endpoint: "verdict", label: "client score", body: { ...completed, score: 100 }, code: "VALIDATION_ERROR" },
    { endpoint: "verdict", label: "client rubric", body: { ...completed, rubric: challenge.rubric }, code: "VALIDATION_ERROR" },
  ];
  for (const { endpoint, label, body, code } of cases) await expectError(await post(request, endpoint, body), code, label);
});

test("production HTTP enforces transport limits on both AI routes", suite, async (t) => {
  const request = await startMockServer(t);
  for (const endpoint of ["question", "verdict"] as const) {
    const path = `/api/arena/${endpoint}`;
    await expectError(await post(request, endpoint, {}, { "Content-Type": "text/plain" }), "UNSUPPORTED_MEDIA_TYPE", `${endpoint} non-JSON content type`);
    await expectError(await request(path, {
      method: "POST", body: "{", headers: { "Content-Type": "application/json" },
    }), "INVALID_JSON", `${endpoint} malformed JSON`);

    const stream = new ReadableStream<Uint8Array>({ start(controller) {
      controller.enqueue(new Uint8Array(LIMITS.bodyBytes).fill(32));
      controller.enqueue(new Uint8Array([32]));
      controller.close();
    } });
    const options = { method: "POST", body: stream, headers: { "Content-Type": "application/json" }, duplex: "half" } as const;
    await expectError(await request(path, options), "PAYLOAD_TOO_LARGE", `${endpoint} chunked body over 128 KiB`);
  }
});

test("production HTTP suppresses simultaneous duplicates and shares the request window across AI routes", suite, async (t) => {
  const request = await startMockServer(t, 4);
  const challenge = await challengeDetail(request);
  const completed = valueOf(validateVerdictRequest(capture.request, [challenge]), "published fixture");
  const initial = { ...completed, sessionId: "be08-duplicate-question", turns: [] };

  for (const [endpoint, snapshot] of [["question", initial], ["verdict", completed]] as const) {
    const responses = await Promise.all([post(request, endpoint, snapshot), post(request, endpoint, snapshot)]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 429], endpoint);
    const accepted = responses.find(({ ok }) => ok)!;
    const duplicate = responses.find(({ ok }) => !ok)!;
    const error = await expectError(duplicate, "RATE_LIMITED", `${endpoint} concurrent duplicate`);
    assert.match(error.message, /already running or recently succeeded/);
    assert.notEqual(aiHeaders(accepted), aiHeaders(duplicate));
    const data = await json(accepted, 200, endpoint);
    const result = endpoint === "question"
      ? valueOf(validateQuestionResponse(data, snapshot, [challenge]), endpoint)
      : valueOf(validateVerdictResponse(data, snapshot, [challenge]), endpoint);
    assert.equal(result.mode, "mock");
  }

  const next = { ...initial, sessionId: "be08-new-session" };
  const response = await post(request, "question", next, { "X-Forwarded-For": "192.0.2.70" });
  const error = await expectError(response, "RATE_LIMITED", "shared request limit on a fresh session");
  assert.match(error.message, /usage limit/);
  assert.equal((await challengeDetail(request)).id, CHALLENGE_ID);
});
