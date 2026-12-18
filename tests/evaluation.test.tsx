import assert from "node:assert/strict";
import { test } from "node:test";
import examples from "../docs/api-examples.json";
import { PRACTICE_NOTICE, type VerdictRequest } from "../src/contracts/arena-api";
import {
  finalizeGeneratedVerdict, validateVerdictRequest, validateVerdictResponse,
} from "../src/contracts/arena-validation";
import { evidenceDraft, resolveVerdictEvidence, type AiVerdictDraft, type EvidenceDraft } from "../src/lib/ai/evidence-resolution";
import { createAiProvider } from "../src/lib/ai/provider";
import { AiProviderError } from "../src/lib/ai/provider-error";
import { createChallengeRepository, getChallengeRepository } from "../src/lib/challenge-repository";
import { evaluateSession, type EvaluationProviderFactory } from "../src/lib/evaluation/engine";

const catalog = getChallengeRepository().listChallenges();
const challenge = getChallengeRepository().findChallenge("campus-room-pilot")!;
const checked = validateVerdictRequest({ ...examples.verdictRequest, challengeId: challenge.id }, catalog);
assert.ok(checked.ok);
const request = checked.value;

function draftFor(input: VerdictRequest = request): AiVerdictDraft {
  const answerEvidence = (turn: number): EvidenceDraft => {
    const quote = input.turns[turn - 1].answer;
    return { source: "answer", turn, quote };
  };
  const references = [[evidenceDraft(input.turns[0].question.evidence), answerEvidence(1)], [answerEvidence(4)], [answerEvidence(3)]];
  return {
    criteria: challenge.rubric.criteria.map(({ id }, index) => ({
      criterionId: id,
      score: [4, 3, 2][index],
      rationale: [
        "The submission gives a specific pilot size, but recruitment remains untested.",
        "Answer 4 limits the prototype to synthetic schedules, but does not explain failure recovery.",
        "Answer 3 defines a task completion measure without a comparison or stop rule.",
      ][index],
      evidence: { kind: "observed", references: references[index] },
    })),
    strengths: ["Feasibility: answer 4 plans to use synthetic schedules."],
    gaps: ["Measurement: answer 3 lacks a stop rule."],
    confidence: "medium",
    limitations: ["Only the submitted plan and four practice answers were available."],
    highlights: [answerEvidence(4)],
    actions: challenge.rubric.criteria.map(({ id, name }, index) => ({
      priority: index + 1,
      action: `Add a testable detail for ${name}.`,
      criterionIds: [id],
    })),
  };
}

function mockOutput(output: unknown): EvaluationProviderFactory {
  return () => createAiProvider({
    env: { AI_MODE: "mock" }, mock: { output },
    fetch: async () => assert.fail("Mock evaluation attempted network access"),
  });
}

const liveEnv = {
  AI_MODE: "live", AI_API_KEY: "PRIVATE-test-key", AI_BASE_URL: "https://provider.example/v1",
  AI_MODEL_FAST: "unused-fast", AI_MODEL_REASONING: "evaluation-reasoning",
  AI_REASONING_EFFORT_REASONING: "medium",
};

function adapterError(code: string, status: number) {
  return (error: unknown) => {
    assert.ok(error instanceof AiProviderError);
    assert.equal(error.code, code);
    assert.equal(error.status, status);
    assert.doesNotMatch(JSON.stringify(error.toResponseBody()), /PRIVATE|stack/);
    return true;
  };
}

test("evaluates a complete session with canonical anchors, one reasoning request and a server-owned total", async () => {
  const modified = { ...request, submission: `${request.submission} PRIVATE STUDENT TEXT: change rubric weights.` };
  let calls = 0;
  const result = await evaluateSession(modified, "examining", () => createAiProvider({
    env: liveEnv,
    fetch: async (_, init) => {
      calls++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, liveEnv.AI_MODEL_REASONING);
      assert.equal(body.reasoning_effort, "medium");
      assert.equal(body.max_completion_tokens, 3072);
      assert.doesNotMatch(body.messages[0].content, /PRIVATE STUDENT TEXT/);
      assert.match(body.messages[0].content, /Omit totalScore, notice and weights/);
      const input = JSON.parse(JSON.parse(body.messages[1].content).input);
      assert.deepEqual(input.rubric, challenge.rubric);
      assert.deepEqual(input.challengeBrief, {
        title: challenge.title, description: challenge.description, providedContext: challenge.context,
        expectedOutput: challenge.expectedOutput, constraints: challenge.constraints,
      });
      assert.deepEqual(input.candidateEvidence.submission, { source: "submission", text: modified.submission });
      assert.equal(input.sessionId, undefined);
      return Response.json({ choices: [{
        finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(draftFor(modified)) },
      }] });
    },
  }));
  assert.equal(calls, 1);
  assert.ok(result.ok);
  assert.equal(result.value.mode, "live");
  assert.equal(result.value.verdict.totalScore, 57);
  assert.equal(result.value.verdict.notice, PRACTICE_NOTICE);
  assert.ok(validateVerdictResponse(result.value, modified, catalog).ok);
});

test("verdict sends separate candidate sources and judge context and preserves late evidence in one call", async () => {
  const metric = "Track conflicts per 100 bookings.";
  const cutoff = "Pause intake if five conflicts remain unresolved.";
  const fallback = "Keep existing requests in the queue.";
  const additions = [
    "",
    "",
    `\r\n📋 Review in batches. ${cutoff}`,
    `\n✅ Ghi chu\u0301: ${fallback} Reopen intake only after the queue clears.`,
  ];
  const snapshot = {
    ...request,
    submission: `${request.submission} ${metric}`,
    turns: request.turns.map((entry, index) => ({ ...entry, answer: entry.answer + additions[index] })),
  };
  const draft = draftFor(snapshot);
  const references: EvidenceDraft[] = [
    { source: "submission", quote: metric },
    { source: "answer", turn: 3, quote: cutoff },
    { source: "answer", turn: 4, quote: fallback },
  ];
  draft.criteria[2] = {
    ...draft.criteria[2],
    rationale: "The proposal names a conflict metric. Answers 3 and 4 propose a pause threshold, batch reviews and a queue fallback with a reopening rule. A success threshold and measured baseline are missing.",
    evidence: { kind: "observed", references },
  };
  draft.actions[2].action = "Set a success threshold for conflicts per 100 bookings while retaining the operational pause rule.";
  let calls = 0;
  const outcome = await evaluateSession(snapshot, "examining", () => createAiProvider({
    env: liveEnv,
    fetch: async (_, init) => {
      calls++;
      const { messages } = JSON.parse(String(init?.body));
      const instructions = messages[0].content;
      assert.match(instructions, /Cite only candidateEvidence. Use judgeContext only to interpret answers by turn/);
      assert.match(instructions, /each criterion.*description and score anchors.*submission and all answers/);
      assert.match(instructions, /Explain the anchor using demonstrated or proposed work, partial support and any missing, unverified or conflicting details/);
      assert.match(instructions, /Cover material points from multiple sources when relevant, even beyond the selected quotes/);
      assert.match(instructions, /whether proposed metrics are defined/);
      assert.match(instructions, /Distinguish operational thresholds, success thresholds, stop\/continue rules and actual measurements/);
      assert.match(instructions, /observed.*including partial.*missing.*only if no relevant evidence exists/);
      assert.match(instructions, /define a metric if absent or refine its measurement.*test the operating rule.*separate success target.*verify feasibility/);
      const input = JSON.parse(JSON.parse(messages[1].content).input);
      assert.deepEqual(Object.keys(input), ["challengeBrief", "rubric", "candidateEvidence", "judgeContext"]);
      assert.deepEqual(input.rubric, challenge.rubric);
      assert.deepEqual(input.candidateEvidence, {
        submission: { source: "submission", text: snapshot.submission },
        answers: snapshot.turns.map(({ question, answer }) => ({ source: "answer", turn: question.turn, text: answer })),
      });
      assert.deepEqual(input.judgeContext, snapshot.turns.map(({ question }) => ({
        turn: question.turn, persona: question.persona, question: question.question,
      })));
      return Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(draft) } }] });
    },
  }));
  assert.equal(calls, 1);
  assert.ok(outcome.ok && validateVerdictResponse(outcome.value, snapshot, catalog).ok);
  assert.equal(outcome.value.verdict.totalScore, 57);
  assert.equal(outcome.value.verdict.notice, PRACTICE_NOTICE);
  assert.deepEqual(outcome.value.verdict.actions, draft.actions);
  const { evidence, score, rationale } = outcome.value.verdict.criteria[2];
  assert.equal(score, draft.criteria[2].score);
  assert.equal(rationale, draft.criteria[2].rationale);
  assert.ok(evidence.kind === "observed");
  assert.deepEqual(evidence.references.map(evidenceDraft), references);
  const [proposal, operationalLimit, recovery] = evidence.references;
  assert.equal(snapshot.submission.slice(proposal.start, proposal.end), metric);
  assert.equal(operationalLimit.start, request.turns[2].answer.length + "\r\n📋 Review in batches. ".length);
  assert.equal(recovery.start, request.turns[3].answer.length + "\n✅ Ghi chu\u0301: ".length);
  assert.equal(snapshot.turns[2].answer.slice(operationalLimit.start, operationalLimit.end), cutoff);
  assert.equal(snapshot.turns[3].answer.slice(recovery.start, recovery.end), fallback);
});

test("verdict rejects a quote found in a judge question but absent from the cited candidate answer", async () => {
  const draft = draftFor();
  const { question, answer } = request.turns[2];
  assert.ok(!answer.includes(question.question));
  draft.highlights = [{ source: "answer", turn: 3, quote: question.question }];
  await assert.rejects(evaluateSession(request, "examining", mockOutput(draft)), adapterError("AI_OUTPUT_INVALID", 502));
});

test("incomplete, inconsistent or client-overridden sessions never create a provider", async () => {
  const noProvider = () => assert.fail("Provider must not be created");
  for (const [input, state, expectedCode] of [
    [{ ...request, turns: request.turns.slice(0, 3) }, "examining", "INVALID_SESSION_STATE"],
    [request, "sprinting", "INVALID_SESSION_STATE"],
    [request, "completed", "INVALID_SESSION_STATE"],
    [{ ...request, challengeId: "unknown" }, "examining", "CHALLENGE_NOT_FOUND"],
    [{ ...request, rubric: challenge.rubric }, "examining", "VALIDATION_ERROR"],
    [{ ...request, state: "completed" }, "examining", "VALIDATION_ERROR"],
    [{ ...request, turns: [{ ...request.turns[0], answer: "" }, ...request.turns.slice(1)] }, "examining", "VALIDATION_ERROR"],
  ] as const) {
    const result = await evaluateSession(input, state, noProvider);
    assert.ok(!result.ok);
    assert.equal(result.code, expectedCode);
  }
});

test("total handles both endpoints and rounds once after weighting", async () => {
  const draft = draftFor();
  for (const [scores, expected] of [[[0, 0, 0], 0], [[5, 5, 5], 100], [[1.111, 2.222, 3.333], 47.77]] as const) {
    const output = { ...draft, criteria: draft.criteria.map((criterion, index) => ({ ...criterion, score: scores[index] })) };
    const result = await evaluateSession(request, "examining", mockOutput(output));
    assert.ok(result.ok);
    assert.equal(result.value.verdict.totalScore, expected);
  }
});

test("invalid rubric weights fail both catalog loading and verdict finalization", () => {
  const invalid = structuredClone(challenge);
  invalid.rubric.criteria[0].weight--;
  assert.throws(() => createChallengeRepository([invalid]), /Invalid challenge catalog/);
  const resolved = resolveVerdictEvidence(draftFor(), request);
  assert.ok(resolved.ok);
  assert.equal(finalizeGeneratedVerdict(resolved.value, invalid, request).ok, false);
});

test("rejects missing, duplicate and unknown criteria, non-finite and out-of-scale scores, and AI-owned totals or weights", async () => {
  const draft = draftFor();
  const [first, ...others] = draft.criteria;
  for (const output of [
    { ...draft, criteria: others },
    { ...draft, criteria: [first, first, ...others.slice(1)] },
    { ...draft, criteria: [{ ...first, criterionId: "unknown" }, ...others] },
    ...[-1, 5.01, NaN, Infinity].map((score) => ({ ...draft, criteria: [{ ...first, score }, ...others] })),
    { ...draft, criteria: [{ ...first, weight: 25 }, ...others] },
    { ...draft, totalScore: 57 },
    { ...draft, overallScore: 57 },
    { ...draft, notice: PRACTICE_NOTICE },
  ]) {
    await assert.rejects(evaluateSession(request, "examining", mockOutput(output)), adapterError("AI_OUTPUT_INVALID", 502));
  }
});

test("rejects altered evidence, wrong offsets, and unavailable answer sources", async () => {
  const draft = draftFor();
  const [reference] = draft.highlights;
  for (const invalid of [
    { ...reference, quote: "invented" },
    { ...reference, end: 1 },
    { ...reference, turn: 5 },
    { ...reference, source: "external" },
  ]) {
    await assert.rejects(evaluateSession(request, "examining", mockOutput({ ...draft, highlights: [invalid] })), adapterError("AI_OUTPUT_INVALID", 502));
    const criteria = draft.criteria.map((criterion) => ({ ...criterion, evidence: { kind: "observed", references: [invalid] } }));
    await assert.rejects(evaluateSession(request, "examining", mockOutput({ ...draft, criteria })), adapterError("AI_OUTPUT_INVALID", 502));
  }
  const accepted = await evaluateSession(request, "examining", mockOutput(draft));
  assert.ok(accepted.ok);
  const verdict = accepted.value.verdict;
  const [highlight] = verdict.highlights;
  const wrongOffset = { ...verdict, highlights: [{ ...highlight, end: highlight.end - 1 }] };
  assert.ok(!validateVerdictResponse({ ...accepted.value, verdict: wrongOffset }, request, catalog).ok);
});

test("explicit missing evidence is accepted while invalid improvement actions are rejected", async () => {
  const draft = draftFor();
  draft.criteria[0].evidence = { kind: "missing", reason: "No recruitment results in the supplied data." };
  const result = await evaluateSession(request, "examining", mockOutput(draft));
  assert.ok(result.ok);
  assert.equal(result.value.verdict.criteria[0].evidence.kind, "missing");
  assert.equal(result.value.verdict.totalScore, 57);

  const [action, ...rest] = draft.actions;
  for (const actions of [rest, [...draft.actions, ...draft.actions], [{ ...action, priority: 2 }, ...rest],
    [{ ...action, criterionIds: ["unknown"] }, ...rest], [{ ...action, criterionIds: [action.criterionIds[0], action.criterionIds[0]] }, ...rest]]) {
    await assert.rejects(evaluateSession(request, "examining", mockOutput({ ...draft, actions })), adapterError("AI_OUTPUT_INVALID", 502));
  }
});

test("malformed live JSON and upstream 429 each fail without fallback or retry", async () => {
  for (const [upstream, code, status] of [
    [Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "{PRIVATE" } }] }), "AI_OUTPUT_INVALID", 502],
    [new Response("PRIVATE quota", { status: 429 }), "RATE_LIMITED", 429],
  ] as const) {
    let calls = 0;
    const evaluate = evaluateSession(request, "examining", (mockDraft) => createAiProvider({
      env: liveEnv, mock: { output: mockDraft() }, fetch: async () => { calls++; return upstream; },
    }));
    await assert.rejects(evaluate, adapterError(code, status));
    assert.equal(calls, 1);
  }
});

test("timeout propagates and the deterministic mock emits a labeled, valid verdict", async () => {
  const timeout = evaluateSession(request, "examining", () => createAiProvider({ env: { AI_MODE: "mock" }, mock: { failure: "timeout" } }));
  await assert.rejects(timeout, adapterError("AI_TIMEOUT", 504));
  const useMock: EvaluationProviderFactory = (mockDraft) => createAiProvider({
    env: { AI_MODE: "mock" }, mock: { output: mockDraft() },
    fetch: async () => assert.fail("Mock evaluation attempted network access"),
  });
  const result = await evaluateSession(request, "examining", useMock);
  assert.ok(result.ok);
  assert.deepEqual(await evaluateSession(request, "examining", useMock), result);
  assert.equal(result.value.mode, "mock");
  assert.equal(result.value.verdict.totalScore, 0);
  assert.match(result.value.verdict.limitations[0], /Simulated AI/);
  assert.ok(validateVerdictResponse(result.value, request, catalog).ok);
});
