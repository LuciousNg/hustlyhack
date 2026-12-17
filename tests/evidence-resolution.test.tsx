import assert from "node:assert/strict";
import { test } from "node:test";
import { handleQuestion } from "../src/app/api/arena/question/handler";
import { protectArenaRequest } from "../src/app/api/arena/protected-route";
import { arenaProtectionConfig, createArenaProtection } from "../src/app/api/arena/protection";
import { validateQuestionResponse } from "../src/contracts/arena-validation";
import { resolveEvidence } from "../src/lib/ai/evidence-resolution";
import { createAiProvider } from "../src/lib/ai/provider";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import type { WarRoomTurn } from "../src/types/arena";

const path = "question.evidence";

test("resolves unique quotes at the beginning, middle and end using exact UTF-16 indices", () => {
  for (const [submission, quote, start, end] of [
    ["Pilot booking plan", "Pilot", 0, 5],
    ["x Thử đặt phòng y", "đặt phòng", 6, 15],
    ["Pilot booking plan", "plan", 14, 18],
    ["a🧪 b🚪!", "b🚪", 4, 7],
    ["e\u0301 and pilot", "e\u0301", 0, 2],
    ["x  one\r\ntwo  y", "  one\r\ntwo  ", 1, 13],
    ["x\n one\ntwo\ny", " one\ntwo\n", 2, 11],
  ] as const) {
    const result = resolveEvidence({ source: "submission", quote }, { submission, turns: [] }, path);
    assert.ok(result.ok);
    assert.deepEqual(result.value, { source: "submission", start, end, quote });
    assert.equal(submission.slice(result.value.start, result.value.end), quote);
  }
});

test("rejects missing, altered, normalized, noncontiguous and ambiguous quotations", () => {
  for (const [submission, quote, rule] of [
    ["pilot plan", "", "text_bounds"],
    ["pilot plan", "  ", "text_bounds"],
    ["pilot plan", "absent", "evidence_quote"],
    ["Pilot plan", "pilot", "evidence_quote"],
    ["Pilot, plan", "Pilot plan", "evidence_quote"],
    ["Pilot room plan", "Pilot plan", "evidence_quote"],
    ["Pilot plan", " Pilot ", "evidence_quote"],
    ["Cafe\u0301", "Café", "evidence_quote"],
    ["one\r\ntwo", "one\ntwo", "evidence_quote"],
    ["one\ntwo", "one\r\ntwo", "evidence_quote"],
    ["pilot and pilot", "pilot", "evidence_quote_ambiguous"],
    ["ababa", "aba", "evidence_quote_ambiguous"],
  ] as const) {
    const result = resolveEvidence({ source: "submission", quote }, { submission, turns: [] }, path);
    assert.ok(!result.ok);
    assert.equal(result.issues[0].rule, rule);
  }
});

test("uses only the selected canonical source and rejects foreign and future references", () => {
  const turns: WarRoomTurn[] = [{
    question: { turn: 1, persona: "investor", question: "How will you choose a baseline?", intent: "Test the baseline.",
      evidence: { source: "submission", start: 0, end: 8, quote: "baseline" } },
    answer: "🧪 Count completed bookings.",
  }];
  const sources = { submission: "baseline week", turns };
  const quote = "Count completed bookings.";
  assert.deepEqual(resolveEvidence({ source: "answer", turn: 1, quote }, sources, path), {
    ok: true, value: { source: "answer", turn: 1, start: 3, end: 3 + quote.length, quote },
  });
  for (const [draft, rule] of [
    [{ source: "external", quote }, "evidence_source"],
    [{ source: "answer", turn: 2, quote }, "evidence_reference"],
    [{ source: "answer", turn: 1, quote: "baseline" }, "evidence_quote"],
    [{ source: "submission", quote }, "evidence_quote"],
    [{ source: "submission", turn: 1, quote: "baseline" }, "unexpected_field"],
    [{ source: "answer", turn: 1, quote, start: 3, end: 3 + quote.length }, "unexpected_field"],
  ] as const) {
    const result = resolveEvidence(draft, sources, path);
    assert.ok(!result.ok);
    assert.equal(result.issues[0].rule, rule);
  }
});

test("a rejected AI citation is never replaced or retried even with an available retry budget", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const guard = createArenaProtection({ ...arenaProtectionConfig({}), hourlyGenerations: 2 });
  const input = { sessionId: "resolution-test", challengeId: "campus-room-pilot", turns: [],
    submission: "Pilot PRIVATE_QUOTE compared with another PRIVATE_QUOTE." };
  const request = new Request("http://localhost/api/arena/question", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  let calls = 0;
  const response = await protectArenaRequest("question", (generate) => handleQuestion(request, (fixture) => createAiProvider({
    env: { AI_MODE: "live", AI_PROVIDER: "gemini-native", AI_GEMINI_AUTH_MODE: "google-api-key", AI_MAX_RETRIES: "1",
      AI_API_KEY: "PRIVATE_KEY", AI_BASE_URL: "https://generativelanguage.googleapis.com",
      AI_MODEL_FAST: "gemini-3.5-flash-lite", AI_MODEL_REASONING: "gemini-3.8-flash" },
    mock: { output: fixture() },
    fetch: async () => {
      calls++;
      const text = JSON.stringify({ ...fixture(), evidence: { source: "submission", quote: "PRIVATE_QUOTE" } });
      return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text }] } }] });
    },
    timing: { wait: async () => assert.fail("Evidence failure must not retry") },
  }), generate), { protection: guard, mode: "live" });
  assert.equal(calls, 1);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: { code: "AI_OUTPUT_INVALID", message: "AI service returned invalid structured output." } });
  const line = String(log.mock.calls[0].arguments[0]);
  assert.doesNotMatch(line, /PRIVATE/);
  const metric = JSON.parse(line);
  assert.equal(metric.retryEligibility, "not_503");
  assert.equal(metric.outputValidation[0].category, "EVIDENCE_QUOTE_AMBIGUOUS");
});

test("the simulated question selects a wider exact excerpt when its initial hint repeats", async () => {
  const repeat = "x".repeat(101);
  const input = { sessionId: "mock-repeat", challengeId: "campus-room-pilot", turns: [],
    submission: `${repeat} 🧪 baseline ${repeat}` };
  const request = new Request("http://localhost/api/arena/question", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const response = await handleQuestion(request, (fixture) => createAiProvider({
    env: { AI_MODE: "mock" }, mock: { output: fixture() }, fetch: async () => assert.fail("Mock used the network"),
  }));
  assert.equal(response.status, 200);
  const checked = validateQuestionResponse(await response.json(), input, getChallengeRepository().listChallenges());
  assert.ok(checked.ok);
  assert.equal(checked.value.mode, "mock");
  assert.deepEqual(checked.value.question.evidence, { source: "submission", start: 0, end: input.submission.length, quote: input.submission });
});
