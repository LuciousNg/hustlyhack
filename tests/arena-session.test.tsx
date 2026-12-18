import assert from "node:assert/strict";
import { test } from "node:test";
import example from "../docs/verdict-http-example.json";
import { LIMITS } from "../src/contracts/arena-api";
import { validatePracticeSession, validateVerdictRequest, validateVerdictResponse } from "../src/contracts/arena-validation";
import { arenaChallenge } from "../src/features/arena/arena-catalog";
import { restoreSprint, startSprint, updateSession } from "../src/features/arena/session";

const challenge = arenaChallenge(example.request.challengeId)!;
const catalog = [challenge.serverChallenge!];
const now = Date.parse("2026-12-18T12:30:00.123Z");
const duration = challenge.durationMinutes * 60_000;

test("start and resume preserve canonical identity and UTC deadlines, including after expiry", () => {
  const session = startSprint(challenge, "", now);
  assert.match(session.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(session.id.length <= LIMITS.id);
  assert.equal(session.startedAt, "2026-12-18T12:30:00.123Z");
  assert.equal(session.expiresAt, new Date(now + duration).toISOString());
  assert.deepEqual(restoreSprint(challenge, JSON.stringify(session), now + duration + 1), session);
  assert.equal(validatePracticeSession(session, catalog).ok, true);
  for (const patch of [{ id: "BAD_ID" }, { challengeId: "other" }, { expiresAt: session.startedAt }, { state: "examining" }]) {
    assert.throws(() => restoreSprint(challenge, JSON.stringify({ ...session, ...patch })));
  }
});

test("old running and paused saves retain their text and remaining time during migration", () => {
  for (const deadline of [null, now + 500]) {
    const legacy = { draft: " old draft\n", remainingMs: 1000, deadline };
    const restored = restoreSprint(challenge, JSON.stringify(legacy), now);
    assert.equal(restored.submission, legacy.draft);
    assert.equal(Date.parse(restored.expiresAt!), deadline ?? now + 1000);
  }
  assert.throws(() => restoreSprint(challenge, "{"));
  assert.throws(() => restoreSprint(challenge, JSON.stringify({ draft: 4 })));
});

test("draft updates enforce UTF-16 bounds, reject blank submissions and freeze the exact text", () => {
  const sprint = startSprint(challenge);
  const apply = (draft: string) => updateSession(challenge, sprint, { type: "write", draft });
  for (const draft of ["", "  \n\t"]) {
    const blank = apply(draft);
    assert.equal(updateSession(challenge, blank, { type: "submit" }), blank);
  }
  const exact = " " + "😀".repeat(7999) + "\n";
  assert.equal(exact.length, LIMITS.submission);
  assert.equal(apply(exact + "x"), sprint);
  const written = apply(exact);
  const submitted = updateSession(challenge, written, { type: "submit" });
  assert.equal(submitted.state, "submitted");
  assert.equal(submitted.submission, exact);
  const room = updateSession(challenge, submitted, { type: "examine" });
  for (const frozen of [submitted, room]) {
    assert.equal(updateSession(challenge, frozen, { type: "write", draft: "changed" }), frozen);
    assert.equal(frozen.id, sprint.id);
    assert.equal(frozen.submission, exact);
  }
});

test("expired sprint can finish all four turns; improving starts a fresh examination history", () => {
  const request = validateVerdictRequest(example.request, catalog);
  assert.ok(request.ok);
  const response = validateVerdictResponse(example.response, request.value, catalog);
  assert.ok(response.ok);
  let session = startSprint(challenge, request.value.submission, 0);
  session = updateSession(challenge, session, { type: "submit" });
  session = updateSession(challenge, session, { type: "examine" });
  const turns = request.value.turns;
  const progress = (count: number) => updateSession(challenge, session, {
    type: "progress", turns: turns.slice(0, count), pending: turns[count]?.question ?? null,
  });
  for (let i = 0; i <= turns.length; i++) session = progress(i);
  assert.equal(session.turns.length, 4);
  assert.equal(progress(0), session);
  const finish = (sessionId: string) => updateSession(challenge, session, {
    type: "complete", response: { ...response.value, sessionId },
  });
  assert.equal(finish("other-session"), session);
  const completed = finish(session.id);
  assert.equal(completed.state, "completed");
  assert.equal(validatePracticeSession(completed, catalog).ok, true);
  const retry = startSprint(challenge, completed.submission!);
  assert.notEqual(retry.id, completed.id);
  assert.equal(retry.state, "sprinting");
  assert.equal(retry.submission, completed.submission);
  assert.deepEqual(retry.turns, []);
  assert.equal(retry.verdict, null);
});
