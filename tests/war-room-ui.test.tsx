import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ArenaThemeProvider } from "../src/components/arena-theme-provider";
import { TURN_PERSONAS, type QuestionRequest } from "../src/contracts/arena-api";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { ModeBadge, QuestionBlock, WarRoom } from "../src/features/arena/war-room-view";
import { answered, initialRoom, requestQuestion, roomReducer, validAnswer } from "../src/features/arena/war-room";

const challenge = getChallengeRepository().listChallenges()[0];
const initial: QuestionRequest = {
  sessionId: "ui-test", challengeId: challenge.id, submission: "We expect fewer conflicts.", turns: [],
};

function response(request: QuestionRequest) {
  const i = request.turns.length;
  const quote = i ? request.turns[i - 1].answer : request.submission;
  return {
    sessionId: request.sessionId, challengeId: request.challengeId, mode: "mock" as const,
    question: {
      turn: i + 1, persona: TURN_PERSONAS[i], question: `What supports “${quote}”?`, intent: "Check evidence.",
      evidence: {
        start: 0, end: quote.length, quote,
        ...(i ? { source: "answer" as const, turn: i } : { source: "submission" as const }),
      },
      ...(i ? { followUpToTurn: i } : {}),
    },
  };
}

test("practice panel identifies the current judge without offering preview switches", () => {
  const html = renderToStaticMarkup(
    <ArenaThemeProvider>
      <WarRoom sessionId={initial.sessionId} onProgress={() => {}} challenge={challenge} submission={initial.submission} onExit={() => {}} onVerdict={() => {}} />
    </ArenaThemeProvider>,
  );
  assert.match(html, /aria-label="Judges"/);
  assert.equal(html.match(/aria-current="true"/g)?.length, 1);
  assert.match(html, /The Investor/);
  assert.match(html, /The Skeptic/);
  assert.match(html, /The Technical Judge/);
  assert.doesNotMatch(html, /role="tab"/);
  assert.match(html, /<summary[^>]*>Your submission<\/summary>/);
});

test("active evidence has an accessible context trigger while the transcript keeps its inline quote", () => {
  const question = response(initial).question;
  const render = (onEvidence?: () => void) => renderToStaticMarkup(
    <ArenaThemeProvider><QuestionBlock question={question} onEvidence={onEvidence} /></ArenaThemeProvider>,
  );
  assert.match(render(() => {}), /<button[^>]*>View evidence in context<\/button>/);
  assert.doesNotMatch(render(), /View evidence in context/);
  assert.ok(render().includes(initial.submission));
});

test("only confirmed API modes get a Live or Mock badge", () => {
  for (const mode of ["live", "mock", undefined] as const) {
    const html = renderToStaticMarkup(<ArenaThemeProvider><ModeBadge mode={mode} /></ArenaThemeProvider>);
    assert.equal(html.includes("Live AI"), mode === "live");
    assert.equal(html.includes("Simulated AI (Mock)"), mode === "mock");
  }
});

test("four question snapshots contain answered turns only and finish without a fifth request", async t => {
  const bodies: QuestionRequest[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "/api/arena/question");
    const request = JSON.parse(String(options.body));
    bodies.push(request);
    return Response.json(response(request));
  });
  let room = initialRoom;
  for (const [i, persona] of TURN_PERSONAS.entries()) {
    const request = { ...initial, turns: answered(room) };
    const result = await requestQuestion(request, challenge, new AbortController().signal, room.mode);
    room = roomReducer(room, result);
    assert.equal(room.pending?.persona, persona);
    assert.equal(room.turns.length, i);
    assert.equal(room.draft, "");
    assert.ok(room.pending);
    const html = renderToStaticMarkup(<ArenaThemeProvider><QuestionBlock question={room.pending} /></ArenaThemeProvider>);
    assert.ok(html.includes(i ? `Answer ${i}` : "Submission"));
    assert.ok(html.includes(i ? `Answer text ${i}` : initial.submission));
    assert.equal(roomReducer(room, { type: "send" }), room);
    room = roomReducer(room, { type: "write", value: `Answer text ${i + 1}` });
    room = roomReducer(room, { type: "send" });
    assert.equal(roomReducer(room, { type: "send" }), room);
  }
  assert.equal(room.status, "ready");
  assert.equal(room.turns[3].answer, "Answer text 4");
  assert.deepEqual(bodies.map(body => body.turns.length), [0, 1, 2, 3]);
  assert.deepEqual(Object.keys(bodies[0]).sort(), ["challengeId", "sessionId", "submission", "turns"]);
  assert.equal(validAnswer("  "), false);
  assert.equal(validAnswer("x".repeat(4001)), false);
});

test("timeout, rate limit and invalid responses preserve the draft until a validated retry", async t => {
  let room = roomReducer(initialRoom, { type: "received", data: response(initial) });
  const draft = "  Measure weekly conflicts.  ";
  room = roomReducer(room, { type: "write", value: draft });
  const request = { ...initial, turns: answered(room) };
  const good = response(request);
  const bad = [
    new Response(null, { status: 504 }), new Response(null, { status: 429 }), new Response("{"),
    Response.json({ ...good, sessionId: "different" }),
    Response.json({ ...good, mode: "live" }),
    Response.json({ ...good, question: { ...good.question, turn: 3 } }),
    Response.json({ ...good, question: { ...good.question, evidence: { ...good.question.evidence, quote: "invented" } } }),
  ];
  t.mock.method(globalThis, "fetch", async () => bad.shift() ?? Response.json(good));
  while (bad.length) {
    room = roomReducer(room, { type: "send" });
    room = roomReducer(room, await requestQuestion(request, challenge, new AbortController().signal, room.mode));
    assert.equal(room.status, "failed");
    assert.equal(room.draft, draft);
    assert.equal(room.turns.length, 0);
    assert.deepEqual(answered(room), request.turns);
  }
  room = roomReducer(room, { type: "send" });
  room = roomReducer(room, await requestQuestion(request, challenge, new AbortController().signal, room.mode));
  assert.equal(room.status, "answering");
  assert.deepEqual(room.turns, request.turns);
  assert.equal(room.pending?.turn, 2);
});
