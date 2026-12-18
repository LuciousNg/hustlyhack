import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ArenaThemeProvider } from "../src/components/arena-theme-provider";
import { TURN_PERSONAS, type QuestionRequest } from "../src/contracts/arena-api";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { ModeBadge, QuestionBlock, WarRoom } from "../src/features/arena/war-room-view";
import { initialRoom, requestQuestion, roomReducer, validAnswer } from "../src/features/arena/war-room";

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
    assert.equal(html.includes("Simulated AI"), mode === "mock");
  }
});

test("four question snapshots contain answered turns only and finish without a fifth request", async t => {
  const bodies: QuestionRequest[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "/api/arena/question");
    assert.equal(options.method, "POST");
    assert.equal(new Headers(options.headers).get("content-type"), "application/json");
    const request = JSON.parse(String(options.body));
    bodies.push(request);
    return Response.json(response(request));
  });
  let room = initialRoom;
  for (const [i, persona] of TURN_PERSONAS.entries()) {
    const request = { ...initial, turns: room.turns };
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
  room = roomReducer(room, { type: "send" });
  const request = { ...initial, turns: room.turns };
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
    assert.equal(room.turns.length, 1);
    assert.equal(room.turns, request.turns);
  }
  room = roomReducer(room, { type: "send" });
  room = roomReducer(room, await requestQuestion(request, challenge, new AbortController().signal, room.mode));
  assert.equal(room.status, "answering");
  assert.deepEqual(room.turns, request.turns);
  assert.equal(room.pending?.turn, 2);
});

test("question failures validate v1 envelopes and retain request IDs and retry hints", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  for (const [status, code] of [
    [400, "VALIDATION_ERROR"], [400, "INVALID_JSON"], [404, "CHALLENGE_NOT_FOUND"],
    [409, "INVALID_SESSION_STATE"], [413, "PAYLOAD_TOO_LARGE"], [415, "UNSUPPORTED_MEDIA_TYPE"],
    [429, "RATE_LIMITED"], [500, "INTERNAL_ERROR"], [502, "AI_OUTPUT_INVALID"],
    [503, "AI_UNAVAILABLE"], [504, "AI_TIMEOUT"],
  ] as const) {
    const error = { code, message: "Public error", ...(status === 429 ? { retryAfterSeconds: 5 } : {}) };
    const headers = new Headers({ "X-Request-ID": "request-123" });
    fetch.mock.mockImplementation(async () => Response.json({ error }, { status, headers }));
    const before = Date.now();
    const result = await requestQuestion(initial, challenge, new AbortController().signal);
    assert.ok(result.type === "failed");
    assert.equal(result.code, code);
    assert.match(result.message, /request-123/);
    if (status === 429) assert.ok(result.retryAt! >= before + 5000);
  }
  const html = new Response("<html>proxy error</html>", {
    status: 429, headers: { "Content-Type": "text/html", "Retry-After": "30", "X-Request-ID": "proxy-123" },
  });
  const json = t.mock.method(html, "json");
  fetch.mock.mockImplementation(async () => html);
  const before = Date.now();
  const result = await requestQuestion(initial, challenge, new AbortController().signal);
  assert.ok(result.type === "failed");
  assert.match(result.message, /non-JSON.*429.*proxy-123/);
  assert.ok(result.retryAt! >= before + 30_000);
  assert.equal(json.mock.callCount(), 0);
  for (const code of ["INVALID_REQUEST", "RATE_LIMITED"]) {
    fetch.mock.mockImplementation(async () => Response.json({ error: { code, message: "Bad error" } }, { status: 400 }));
    const invalid = await requestQuestion(initial, challenge, new AbortController().signal);
    assert.ok(invalid.type === "failed");
    assert.equal(invalid.code, undefined);
    assert.match(invalid.message, /Unexpected error response/);
  }
});

test("extra request fields and outer envelopes never reach the wire", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  const extra = { ...initial, mode: "mock" };
  const invalid = { ...initial, turns: [{ question: response(initial), answer: "answer" }] };
  for (const request of [extra, invalid]) {
    assert.equal((await requestQuestion(request as QuestionRequest, challenge, new AbortController().signal)).type, "failed");
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("a response arriving after timeout or user cancellation cannot become a question", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  for (const reason of ["TimeoutError", "AbortError"]) {
    const controller = new AbortController();
    fetch.mock.mockImplementation(async () => {
      controller.abort(new DOMException("test", reason));
      return Response.json(response(initial));
    });
    const result = await requestQuestion(initial, challenge, controller.signal);
    assert.ok(result.type === "failed");
    assert.match(result.message, reason === "TimeoutError" ? /too long/ : /Stopped waiting/);
  }
});
