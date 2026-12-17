import assert from "node:assert/strict";
import { test } from "node:test";
import example from "../docs/verdict-http-example.json";
import { validateVerdictRequest, validateVerdictResponse } from "../src/contracts/arena-validation";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import {
  initialSession,
  MAX_CHARACTERS,
  parseDraft,
  sessionReducer as reduce,
  timeLeft,
} from "../src/features/arena/session";

const home = initialSession(1);
const brief = reduce(home, { type: "brief" });
const sprint = reduce(brief, { type: "sprint" });
const written = reduce(sprint, { type: "write", draft: "Synthetic plan" });

test("session requires briefing, review and confirmation in order", () => {
  assert.equal(home.phase, "browsing");
  assert.equal(brief.phase, "briefing");
  assert.equal(sprint.phase, "sprinting");
  assert.equal(reduce(home, { type: "sprint" }), home);
  assert.equal(reduce(written, { type: "confirm", now: 10 }), written);
  const review = reduce(written, { type: "review" });
  assert.equal(review.phase, "submitting");
  assert.deepEqual(reduce(review, { type: "edit" }), written);
  const room = reduce(review, { type: "confirm", now: 20 });
  assert.equal(room.phase, "war_room");
  assert.equal(reduce(room, { type: "write", draft: "" }), room);
  assert.deepEqual(reduce(room, { type: "edit" }), written);
  const catalog = getChallengeRepository().listChallenges();
  const request = validateVerdictRequest(example.request, catalog);
  assert.ok(request.ok);
  const result = validateVerdictResponse(example.response, request.value, catalog);
  assert.ok(result.ok);
  const action = { type: "verdict" as const, response: result.value, turns: request.value.turns };
  assert.equal(reduce(written, action), written);
  const scored = reduce(room, action);
  assert.equal(scored.phase, "verdict");
  assert.deepEqual(reduce(scored, { type: "improve", minutes: 35 }), {
    phase: "sprinting", draft: written.draft, deadline: null, remainingMs: 2100000,
  });
});

test("invalid drafts stay editable and pasted text is never truncated", () => {
  for (const draft of ["", " \n ", "x".repeat(MAX_CHARACTERS + 1)]) {
    const state = reduce(sprint, { type: "write", draft });
    assert.equal(reduce(state, { type: "review" }), state);
    assert.equal(state.draft, draft);
  }
  const limit = reduce(sprint, { type: "write", draft: "x".repeat(MAX_CHARACTERS) });
  assert.equal(reduce(limit, { type: "review" }).phase, "submitting");
});

test("pause and resume preserve partial seconds and expiry keeps the response", () => {
  const running = reduce(written, { type: "run", now: 500 });
  assert.equal(reduce(running, { type: "run", now: 800 }), running);
  const paused = reduce(running, { type: "pause", now: 1750 });
  assert.equal(timeLeft(paused, 100000), 58750);
  const resumed = reduce(paused, { type: "run", now: 100000 });
  assert.equal(timeLeft(resumed, 200000), 0);
  assert.equal(resumed.draft, written.draft);
  assert.equal(reduce(resumed, { type: "write", draft: "Updated" }).draft, "Updated");
  const review = reduce(resumed, { type: "review" });
  const room = reduce(review, { type: "confirm", now: 101000 });
  assert.equal(timeLeft(room, 200000), 57750);
});

test("recovery restores the prior phase and draft", () => {
  const error = reduce(written, { type: "fail", message: "Retry" });
  assert.equal(error.phase, "error");
  assert.equal(reduce(error, { type: "review" }), error);
  assert.deepEqual(reduce(error, { type: "recover" }), written);
});

test("restore validates clock bounds and ignores stored phase and extra fields", () => {
  const raw = { draft: "Plan", remainingMs: 5000, deadline: 8000 };
  const saved = parseDraft(JSON.stringify({ ...raw, phase: "war_room" }), 60000, 5000);
  assert.deepEqual(saved, raw);
  const restored = reduce(brief, { type: "sprint", saved });
  assert.equal(timeLeft(restored, 5000), 3000);
  assert.equal(restored.phase, "sprinting");
  for (const bad of [{ draft: 1 }, { remainingMs: -1 }, { remainingMs: 60001 }, { deadline: 10001 }]) {
    assert.throws(() => parseDraft(JSON.stringify({ ...raw, ...bad }), 60000, 5000));
  }
  assert.throws(() => parseDraft("{", 60000, 5000));
});
