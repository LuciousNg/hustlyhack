import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import example from "../docs/verdict-http-example.json";
import { ArenaThemeProvider } from "../src/components/arena-theme-provider";
import { validateVerdictRequest, validateVerdictResponse } from "../src/contracts/arena-validation";
import { requestVerdict } from "../src/features/arena/verdict";
import { VerdictRequestPanel, VerdictView } from "../src/features/arena/verdict-view";
import { getChallengeRepository } from "../src/lib/challenge-repository";

const catalog = getChallengeRepository().listChallenges();
const request = validateVerdictRequest(example.request, catalog);
assert.ok(request.ok);
const snapshot = request.value;
const challenge = catalog.find(item => item.id === snapshot.challengeId)!;

function render(value: unknown) {
  const result = validateVerdictResponse(value, snapshot, catalog);
  assert.ok(result.ok);
  return renderToStaticMarkup(
    <ArenaThemeProvider>
      <VerdictView challenge={challenge} response={result.value} turns={snapshot.turns} onRetry={() => {}} />
    </ArenaThemeProvider>,
  );
}

test("renders a validated total and joins shuffled scores to rubric names, weights and evidence", () => {
  const answer = snapshot.turns[0].answer;
  const reference = { source: "answer", turn: 1, start: 0, end: answer.length, quote: answer };
  const scores = structuredClone(example.response.verdict.criteria);
  const html = render({
    ...example.response, mode: "live",
    verdict: {
      ...example.response.verdict,
      criteria: [scores[2], {
        ...scores[0], score: 4, rationale: "Specific success measure.",
        evidence: { kind: "observed", references: [reference] },
      }, scores[1]],
      totalScore: 20, strengths: ["Specific metric"], gaps: ["No threshold"],
      limitations: ["Synthetic test"], highlights: [reference],
    },
  });
  assert.match(html, /20 \/ 100/);
  assert.match(html.replace(/\s+/g, " "), /Problem and evidence.*Weight 25%.*4 \/ 5.*Observation.*Answer 1.*Inference.*Specific success measure/);
  assert.ok(html.includes(answer));
  assert.match(html, /Specific metric/);
  assert.match(html, /No threshold/);
  assert.match(html, /AI-assisted practice feedback, not an official contest result/);
  assert.match(html, /War Room Transcript Highlights/);
  assert.match(html, /Improve &amp; Retry/);
});

test("mock placeholder and missing evidence stay explicit with empty strengths and gaps", () => {
  const html = render(example.response);
  assert.match(html, /Simulated AI \(Mock\)/);
  assert.match(html, /0 \/ 100/);
  assert.match(html, /Your work was not graded/);
  assert.match(html, /low confidence/);
  assert.match(html, /Insufficient Evidence/);
  assert.ok(html.includes(example.response.verdict.criteria[0].evidence.reason));
  assert.match(html, /listed no strengths/);
  assert.match(html, /listed no gaps/);
  let previous = -1;
  for (const { action } of example.response.verdict.actions) {
    const position = html.indexOf(action);
    assert.ok(position > previous);
    previous = position;
  }
});

test("error offers retry and loading replaces the request button", () => {
  const panel = (loading: boolean, error?: string) => renderToStaticMarkup(
    <ArenaThemeProvider>
      <VerdictRequestPanel loading={loading} error={error} onRequest={() => {}} />
    </ArenaThemeProvider>,
  );
  assert.match(panel(false), /Get Final Verdict/);
  const failed = panel(false, "Evaluation timed out");
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Evaluation timed out/);
  assert.match(failed, /Retry/);
  assert.match(panel(true), /Reviewing your submission/);
  assert.doesNotMatch(panel(true), /Get Final Verdict/);
});

test("rejects mismatched totals, invented evidence and mode changes, then retries the same snapshot", async t => {
  const wrongScore = structuredClone(example.response);
  wrongScore.verdict.totalScore = 99;
  const invented = structuredClone(example.response);
  invented.verdict.highlights[0].quote = "Fabricated";
  const replies = [
    new Response(null, { status: 504 }),
    new Response(null, { status: 429, headers: { "Retry-After": "10" } }),
    Response.json(wrongScore), Response.json(invented), Response.json({ ...example.response, mode: "live" }),
    Response.json(example.response),
  ];
  const calls: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    calls.push([url, options.method, JSON.parse(String(options.body))]);
    return replies.shift();
  });
  const run = () => requestVerdict(snapshot, challenge, "mock", new AbortController().signal);
  for (const reason of [/too long/, /10 seconds/, /verified/, /verified/, /mode changed/]) {
    const result = await run();
    assert.ok(!result.ok);
    assert.match(result.message, reason);
  }
  assert.ok((await run()).ok);
  assert.equal(calls.length, 6);
  for (const call of calls) assert.deepEqual(call, ["/api/arena/verdict", "POST", snapshot]);
});
