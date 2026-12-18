import { challengeFixtures } from "../src/data/challenges";
import { requestChallenges } from "../src/features/arena/challenge-request";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ArenaThemeProvider } from "../src/components/arena-theme-provider";
import ChallengeNotFound from "../src/app/arena/[challengeId]/not-found";
import { ChallengeCatalog } from "../src/features/arena/challenge-catalog";
import { ChallengeDetailView } from "../src/features/arena/challenge-detail-view";
import { SprintWorkspace } from "../src/features/arena/sprint-workspace";
import {
  getChallengeById,
  getRubricTotalWeight,
  listChallenges,
} from "../src/features/arena/challenges";

test("sprint reserves the editor and timer before allowing input during draft restoration", () => {
  const challenge = getChallengeById("campus-meal-rescue");
  assert.ok(challenge);
  const html = renderToStaticMarkup(
    <ArenaThemeProvider><SprintWorkspace challenge={challenge} /></ArenaThemeProvider>,
  );
  assert.match(html, /aria-busy="true" inert=""/);
  assert.match(html, /role="timer"[^>]*>30:00/);
  assert.match(html, /<textarea/);
  assert.match(html, /Restoring draft/);
});

test("every synthetic challenge rubric sums to 100%", () => {
  const summaries = listChallenges();
  assert.ok(summaries.length >= 1);

  for (const summary of summaries) {
    const detail = getChallengeById(summary.id);
    assert.ok(detail, `Missing detail for ${summary.id}`);
    assert.equal(getRubricTotalWeight(detail.rubric), 100);
  }
});

test("listChallenges filters by domain and difficulty and returns empty when unmatched", () => {
  const systems = listChallenges({ domain: "System Architecture" });
  assert.equal(systems.length, 1);
  assert.equal(systems[0]?.id, "offline-exam-checkin");

  const unmatched = listChallenges({
    domain: "Data & AI",
    difficulty: "Advanced",
  });
  assert.equal(unmatched.length, 0);
});

test("catalog and detail expose the canonical brief, source and scoring anchors", () => {
  const challenge = challengeFixtures[0];
  for (const view of [
    <ChallengeCatalog key="catalog" challenges={[challenge]} onReload={() => {}} />,
    <ChallengeDetailView key="detail" challenge={challenge} />,
  ]) {
    const html = renderToStaticMarkup(<ArenaThemeProvider>{view}</ArenaThemeProvider>);
    for (const field of [challenge.title, challenge.context, ...challenge.expectedOutput,
      ...challenge.constraints, challenge.source.title, challenge.source.rightsNote,
      challenge.rubric.status, ...challenge.rubric.criteria.flatMap(c => [
        c.name, c.description, c.weight + "%", ...c.levels.map(level => level.description),
      ])]) assert.ok(html.includes(field), field);
    assert.ok(html.includes('/arena/' + challenge.id));
  }
});

test("empty API catalog offers refresh", () => {
  const html = renderToStaticMarkup(<ArenaThemeProvider><ChallengeCatalog challenges={[]} onReload={() => {}} /></ArenaThemeProvider>);
  assert.match(html, /No challenges available/);
  assert.match(html, /Refresh catalog/);
  assert.doesNotMatch(html, /Clear filters/);
});

test("both GET routes validate their responses, including the requested identity", async t => {
  const challenge = challengeFixtures[0];
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ challenges: [] }));
  assert.deepEqual(await requestChallenges(), { kind: "catalog", challenges: [] });
  assert.equal(fetch.mock.calls[0].arguments[0], "/api/challenges");
  fetch.mock.mockImplementation(async () => Response.json({ challenge }));
  assert.deepEqual(await requestChallenges(challenge.id), { kind: "detail", challenge });
  assert.equal(fetch.mock.calls[1].arguments[0], "/api/challenges/" + challenge.id);
  assert.equal((await requestChallenges("another-id")).kind, "error");
  assert.equal((await requestChallenges()).kind, "error");
});

test("bad IDs, HTTP errors, malformed bodies and network failures have recoverable states", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  assert.equal((await requestChallenges("../")).kind, "error");
  assert.equal(fetch.mock.callCount(), 0);
  for (const [status, code, title] of [
    [400, "VALIDATION_ERROR", "Invalid challenge request"],
    [404, "CHALLENGE_NOT_FOUND", "Challenge not found"],
    [500, "INTERNAL_ERROR", "Challenge data temporarily unavailable"],
    [500, "CHALLENGE_NOT_FOUND", "Unexpected challenge response"],
    [404, "UNKNOWN", "Unexpected challenge response"],
  ] as const) {
    fetch.mock.mockImplementation(async () => Response.json({ error: { code, message: "Test" } }, { status }));
    const result = await requestChallenges("missing");
    assert.ok(result.kind === "error");
    assert.equal(result.title, title);
  }
  const html = new Response("<html/>", { headers: { "content-type": "text/html" } });
  const json = t.mock.method(html, "json");
  fetch.mock.mockImplementation(async () => html);
  assert.equal((await requestChallenges()).kind, "error");
  assert.equal(json.mock.callCount(), 0);
  fetch.mock.mockImplementation(async () => new Response("{", { headers: { "content-type": "application/json" } }));
  assert.equal((await requestChallenges()).kind, "error");
  fetch.mock.mockImplementation(async () => { throw new TypeError("offline"); });
  assert.equal((await requestChallenges()).kind, "error");
});

test("ChallengeNotFound renders an accessible not-found state with link back to /arena", () => {
  const html = renderToStaticMarkup(
    <ArenaThemeProvider>
      <ChallengeNotFound />
    </ArenaThemeProvider>,
  );

  assert.match(html, /Challenge not found/);
  assert.match(html, /href="\/arena"/);
});
