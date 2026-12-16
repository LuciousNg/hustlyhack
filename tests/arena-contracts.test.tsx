import assert from "node:assert/strict";
import { test } from "node:test";
import examples from "../docs/api-examples.json";
import { ERROR_STATUS, LIMITS, TURN_PERSONAS, type ArenaApi } from "../src/contracts/arena-api";
import {
  calculateWeightedTotal, canTransition, evidenceResolves, validateApiErrorResponse,
  validateChallenge, validateChallengeId, validateChallengeResponse, validateChallengesResponse,
  validatePracticeSession, validateQuestionRequest, validateQuestionResponse,
  validateSessionTransition, validateVerdictRequest, validateVerdictResponse,
  type ValidationResult,
} from "../src/contracts/arena-validation";
import { SESSION_STATES, type PracticeSession } from "../src/types/arena";

function valid<T>(checked: ValidationResult<T>): T {
  assert.equal(checked.ok, true, JSON.stringify(checked));
  if (!checked.ok) throw new Error("Fixture failed validation.");
  return checked.value;
}
const challenge = valid(validateChallenge(examples.challengeDetailResponse.challenge));
const catalog = [challenge];
const questionRequest: ArenaApi["POST /api/arena/question"]["request"] = valid(validateQuestionRequest(examples.questionRequest, catalog));
const verdictRequest: ArenaApi["POST /api/arena/verdict"]["request"] = valid(validateVerdictRequest(examples.verdictRequest, catalog));
const verdictResponse = valid(validateVerdictResponse(examples.verdictResponse, verdictRequest, catalog));

test("all published JSON mocks satisfy their corresponding contracts", () => {
  valid(validateChallengesResponse(examples.challengeListResponse));
  valid(validateChallengeResponse(examples.challengeDetailResponse));
  valid(validateQuestionResponse(examples.questionResponse, questionRequest, catalog));
  const followUp = valid(validateQuestionRequest(examples.followUpRequest, catalog));
  valid(validateQuestionResponse(examples.followUpResponse, followUp, catalog));
  valid(validatePracticeSession(examples.readySession, catalog));
  valid(validatePracticeSession(examples.completedSession, catalog));
  valid(validateApiErrorResponse(examples.errorResponse));
});

test("Challenge validates provenance, duration and strictly required fields", () => {
  for (const durationMinutes of [1, 180]) valid(validateChallenge({ ...challenge, durationMinutes }));
  for (const durationMinutes of [0, 181, 1.5, Infinity]) assert.equal(validateChallenge({ ...challenge, durationMinutes }).ok, false);
  assert.equal(validateChallenge({ ...challenge, source: { ...challenge.source, rights: "permission_verified" } }).ok, false);
  assert.equal(validateChallenge({ ...challenge, rubric: { ...challenge.rubric, status: "official_authorized" } }).ok, false);
  assert.equal(validateChallenge({ ...challenge, source: { ...challenge.source, url: "javascript:alert(1)" } }).ok, false);
  assert.equal(validateChallenge({ ...challenge, title: undefined }).ok, false);
  assert.equal(validateChallengesResponse({ challenges: [challenge, challenge] }).ok, false);
  valid(validateChallengeId(challenge.id));
  assert.equal(validateChallengeId("../invalid").ok, false);
  assert.equal(validateChallengeResponse(examples.challengeDetailResponse, "another-challenge").ok, false);
});

test("rubric rejects wrong totals, non-finite/fractional weights, duplicate IDs and invalid scales", () => {
  const [first, second] = challenge.rubric.criteria;
  const invalidCriteria = [
    [{ ...first, weight: 59 }, second],
    [{ ...first, weight: NaN }, second],
    [{ ...first, weight: 60.5 }, { ...second, weight: 39.5 }],
    [first, { ...second, id: first.id }],
    [{ ...first, scale: { min: 1, max: 5 } }, second],
    [{ ...first, scale: { min: 0, max: 0 } }, second],
    [{ ...first, levels: [{ score: 1, description: "Missing zero anchor" }, { score: 5, description: "Top" }] }, second],
    [{ ...first, levels: [...first.levels].reverse() }, second],
  ];
  for (const criteria of invalidCriteria) assert.equal(validateChallenge({ ...challenge, rubric: { ...challenge.rubric, criteria } }).ok, false);
});

test("POST rejects nonobjects, unknown fields and client-owned rubric, score, persona or prompts", () => {
  for (const input of [null, [], "text", 2]) assert.equal(validateQuestionRequest(input, catalog).ok, false);
  for (const key of ["rubric", "score", "systemPrompt", "persona", "mode", "state"]) {
    assert.equal(validateQuestionRequest({ ...questionRequest, [key]: "untrusted" }, catalog).ok, false);
  }
  assert.equal(validateQuestionRequest({ ...questionRequest, turns: [{ question: { ...examples.questionResponse.question, systemPrompt: "override" }, answer: "x" }] }, catalog).ok, false);
});

test("required fields, ID syntax/existence and submission boundaries are checked", () => {
  for (const key of Object.keys(questionRequest)) {
    const input: Record<string, unknown> = { ...questionRequest };
    delete input[key];
    assert.equal(validateQuestionRequest(input, catalog).ok, false);
  }
  valid(validateQuestionRequest({ ...questionRequest, submission: "x".repeat(LIMITS.submission) }, catalog));
  for (const submission of ["", "  ", "x".repeat(LIMITS.submission + 1)]) assert.equal(validateQuestionRequest({ ...questionRequest, submission }, catalog).ok, false);
  assert.equal(validateQuestionRequest({ ...questionRequest, challengeId: "INVALID/ID" }, catalog).ok, false);
  assert.deepEqual(validateQuestionRequest({ ...questionRequest, challengeId: "unknown" }, catalog), {
    ok: false, code: "CHALLENGE_NOT_FOUND", issues: [{ path: "challengeId", message: "Unknown challenge." }],
  });
});

test("answers are required, bounded, and turns/personas follow server policy", () => {
  const request = structuredClone(examples.followUpRequest);
  request.turns[0].answer = "x".repeat(LIMITS.answer);
  valid(validateQuestionRequest(request, catalog));
  for (const answer of ["", " ", "x".repeat(LIMITS.answer + 1)]) assert.equal(validateQuestionRequest({ ...request, turns: [{ ...request.turns[0], answer }] }, catalog).ok, false);
  for (const patch of [{ turn: 2 }, { persona: "skeptic" }, { persona: "admin" }]) {
    assert.equal(validateQuestionRequest({ ...request, turns: [{ ...request.turns[0], question: { ...request.turns[0].question, ...patch } }] }, catalog).ok, false);
  }
});

test("references reject invented quotes, wrong offsets, nonexistent and future answers", () => {
  const response = structuredClone(examples.questionResponse);
  const good = response.question.evidence;
  for (const evidence of [
    { ...good, quote: "invented" }, { ...good, start: good.start + 1 },
    { ...good, end: Infinity }, { ...good, start: 0.5 },
    { ...good, source: "answer", turn: 1 }, { ...good, turn: 1 },
  ]) assert.equal(validateQuestionResponse({ ...response, question: { ...response.question, evidence } }, questionRequest, catalog).ok, false);
  assert.equal(validateVerdictRequest({ ...verdictRequest, turns: verdictRequest.turns.map((t, i) => i === 0 ? { ...t, question: { ...t.question, evidence: { source: "answer", turn: 4, start: 0, end: 3, quote: "The" } } } : t) }, catalog).ok, false);
});

test("UTF-16 references preserve whitespace and handle surrogate pairs", () => {
  const submission = "  🧪 pilot";
  assert.equal(evidenceResolves({ source: "submission", start: 2, end: 4, quote: "🧪" }, submission, []), true);
  assert.equal(evidenceResolves({ source: "submission", start: 0, end: 2, quote: "🧪" }, submission, []), false);
});

test("follow-up must cite its actual preceding answer; response identity/mode must match", () => {
  const request = valid(validateQuestionRequest(examples.followUpRequest, catalog));
  const response = examples.followUpResponse;
  const withoutFollowUp = structuredClone(response) as Record<string, unknown>;
  withoutFollowUp.question = { ...response.question, followUpToTurn: undefined };
  assert.equal(validateQuestionResponse(withoutFollowUp, request, catalog).ok, false);
  assert.equal(validateQuestionResponse({ ...response, question: { ...response.question, evidence: examples.questionResponse.question.evidence } }, request, catalog).ok, false);
  assert.equal(validateQuestionResponse(response, { ...request, turns: [{ ...request.turns[0], answer: "Changed answer" }] }, catalog).ok, false);
  for (const patch of [{ sessionId: "other" }, { challengeId: "other" }, { mode: "fake-live" }]) assert.equal(validateQuestionResponse({ ...response, ...patch }, request, catalog).ok, false);
});

test("question and verdict endpoints enforce opposite completion gates", () => {
  const early = validateVerdictRequest(questionRequest, catalog);
  assert.equal(early.ok, false);
  if (!early.ok) assert.equal(early.code, "INVALID_SESSION_STATE");
  const late = validateQuestionRequest(verdictRequest, catalog);
  assert.equal(late.ok, false);
  if (!late.ok) assert.equal(late.code, "INVALID_SESSION_STATE");
  assert.equal(validateQuestionRequest({ ...verdictRequest, turns: [...verdictRequest.turns, verdictRequest.turns[0]] }, catalog).ok, false);
});

test("weighted total is normalized, order independent and rounded deterministically", () => {
  const scores = verdictResponse.verdict.criteria;
  assert.equal(calculateWeightedTotal(challenge.rubric, scores), 48);
  assert.equal(calculateWeightedTotal(challenge.rubric, [...scores].reverse()), 48);
  assert.equal(calculateWeightedTotal(challenge.rubric, scores.map((s) => ({ ...s, score: 0 }))), 0);
  assert.equal(calculateWeightedTotal(challenge.rubric, scores.map((s) => ({ ...s, score: 5 }))), 100);
  const thirds = { ...challenge.rubric, criteria: challenge.rubric.criteria.map((c) => ({ ...c, scale: { min: 0 as const, max: 3 }, levels: [{ score: 0, description: "None" }, { score: 3, description: "Full" }] })) };
  assert.equal(calculateWeightedTotal(thirds, scores.map((s) => ({ ...s, score: 1 }))), 33.33);
});

test("score computation rejects non-finite, out-of-range and missing/duplicate/unknown criteria", () => {
  const scores = verdictResponse.verdict.criteria;
  for (const score of [NaN, Infinity, -0.1, 5.01]) assert.throws(() => calculateWeightedTotal(challenge.rubric, [{ ...scores[0], score }, scores[1]]));
  assert.throws(() => calculateWeightedTotal(challenge.rubric, scores.slice(0, 1)));
  assert.throws(() => calculateWeightedTotal(challenge.rubric, [scores[0], scores[0]]));
  assert.throws(() => calculateWeightedTotal(challenge.rubric, [{ ...scores[0], criterionId: "unknown" }, scores[1]]));
});

test("verdict rejects AI-supplied totals, invalid criterion scores and unresolved highlights", () => {
  const response = structuredClone(verdictResponse);
  assert.equal(validateVerdictResponse({ ...response, verdict: { ...response.verdict, totalScore: 99 } }, verdictRequest, catalog).ok, false);
  response.verdict.criteria[0].score = 5.1;
  assert.equal(validateVerdictResponse(response, verdictRequest, catalog).ok, false);
  assert.equal(validateVerdictResponse({ ...verdictResponse, verdict: { ...verdictResponse.verdict, highlights: [{ source: "answer", turn: 9, start: 0, end: 3, quote: "bad" }] } }, verdictRequest, catalog).ok, false);
});

test("verdict supports explicit missing evidence, not fabricated quotes", () => {
  const response = structuredClone(verdictResponse);
  response.verdict.criteria[0].evidence = { kind: "missing", reason: "No supplied recruitment results." };
  valid(validateVerdictResponse(response, verdictRequest, catalog));
  assert.equal(validateVerdictResponse({ ...response, verdict: { ...response.verdict, criteria: [{ ...response.verdict.criteria[0], evidence: { kind: "missing" } }, response.verdict.criteria[1]] } }, verdictRequest, catalog).ok, false);
});

test("verdict requires limitations, practice notice and 3..5 prioritized canonical actions", () => {
  const v = verdictResponse.verdict;
  for (const patch of [
    { limitations: [] }, { notice: "Official result" }, { actions: v.actions.slice(0, 2) },
    { actions: [...v.actions, ...v.actions] },
    { actions: v.actions.map((a) => ({ ...a, priority: 1 })) },
    { actions: v.actions.map((a) => ({ ...a, criterionIds: ["unknown"] })) },
  ]) assert.equal(validateVerdictResponse({ ...verdictResponse, verdict: { ...v, ...patch } }, verdictRequest, catalog).ok, false);
});

test("state graph permits exactly the four forward lifecycle changes", () => {
  for (let i = 0; i < SESSION_STATES.length; i++) {
    for (let j = 0; j < SESSION_STATES.length; j++) {
      assert.equal(canTransition(SESSION_STATES[i], SESSION_STATES[j]), j === i + 1);
    }
  }
  assert.equal(new Set(TURN_PERSONAS).size, 3);
});

test("session validates drafts, deadline, state guards and final verdict", () => {
  const complete = valid(validatePracticeSession(examples.completedSession, catalog));
  const sprint: PracticeSession = { ...complete, state: "sprinting", submission: "", turns: [], verdict: null };
  valid(validatePracticeSession(sprint, catalog));
  for (const patch of [
    { expiresAt: "2026-12-17T02:31:00.000Z" }, { startedAt: "invalid" },
    { startedAt: "2026-02-30T02:00:00.000Z" }, { verdict: complete.verdict },
    { state: "submitted", submission: "" }, { state: "completed" },
    { pendingQuestion: verdictRequest.turns[0].question },
  ]) assert.equal(validatePracticeSession({ ...sprint, ...patch }, catalog).ok, false);
  assert.equal(validatePracticeSession({ ...complete, verdict: null }, catalog).ok, false);
  assert.equal(validatePracticeSession({ ...complete, pendingQuestion: verdictRequest.turns[3].question }, catalog).ok, false);
});

test("lifecycle transitions freeze identity, deadlines, submission and answered history", () => {
  const ready = valid(validatePracticeSession(examples.readySession, catalog));
  const complete = valid(validatePracticeSession(examples.completedSession, catalog));
  const sprint: PracticeSession = { ...complete, state: "sprinting", submission: "", turns: [], verdict: null };
  const submitted: PracticeSession = { ...sprint, state: "submitted", submission: verdictRequest.submission };
  const examining: PracticeSession = { ...submitted, state: "examining", pendingQuestion: verdictRequest.turns[0].question };
  valid(validateSessionTransition(ready, sprint, catalog));
  valid(validateSessionTransition(sprint, submitted, catalog));
  valid(validateSessionTransition(submitted, examining, catalog));
  valid(validateSessionTransition({ ...complete, state: "examining", verdict: null }, complete, catalog));
  const reordered = { ...complete, turns: complete.turns.map((t) => ({ answer: t.answer, question: t.question })) };
  valid(validateSessionTransition({ ...complete, state: "examining", verdict: null }, reordered, catalog));
  assert.equal(validateSessionTransition(ready, complete, catalog).ok, false);
  assert.equal(validateSessionTransition(complete, ready, catalog).ok, false);
  assert.equal(validateSessionTransition(submitted, { ...examining, id: "changed" }, catalog).ok, false);
  assert.equal(validateSessionTransition(submitted, { ...examining, submission: `${submitted.submission} changed` }, catalog).ok, false);
  assert.equal(validateSessionTransition(submitted, { ...examining, startedAt: "2026-12-17T03:00:00.000Z", expiresAt: "2026-12-17T03:30:00.000Z" }, catalog).ok, false);
});

test("error responses have stable HTTP mapping and safe bounded retry hints", () => {
  assert.equal(ERROR_STATUS.CHALLENGE_NOT_FOUND, 404);
  assert.equal(ERROR_STATUS.INVALID_SESSION_STATE, 409);
  assert.equal(ERROR_STATUS.AI_TIMEOUT, 504);
  valid(validateApiErrorResponse({ error: { code: "RATE_LIMITED", message: "Try later.", retryAfterSeconds: 30 } }));
  for (const error of [
    { code: "UNKNOWN", message: "x" },
    { code: "RATE_LIMITED", message: "x", retryAfterSeconds: 0 },
    { code: "VALIDATION_ERROR", message: "x", retryAfterSeconds: 10 },
    { code: "AI_UNAVAILABLE", message: "x", providerSecret: "do not expose" },
  ]) assert.equal(validateApiErrorResponse({ error }).ok, false);
});
