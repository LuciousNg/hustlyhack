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
  getProvenanceMeta,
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

test("ChallengeCatalog renders provenance labels, duration, and empty state", () => {
  const challenges = listChallenges();
  const html = renderToStaticMarkup(
    <ArenaThemeProvider>
      <ChallengeCatalog challenges={challenges} />
    </ArenaThemeProvider>,
  );

  assert.match(html, /AI-generated Simulation/);
  assert.match(html, /Public Material/);
  assert.match(html, /30 min sprint/);
  assert.match(html, /href="\/arena\/campus-meal-rescue"/);

  const emptyHtml = renderToStaticMarkup(
    <ArenaThemeProvider>
      <ChallengeCatalog challenges={[]} />
    </ArenaThemeProvider>,
  );
  assert.match(emptyHtml, /No challenges match these filters/);
  assert.match(emptyHtml, /Clear filters/);
});

test("ChallengeDetailView renders brief, constraints, weighted rubric, and Start Solo Sprint CTA", () => {
  const challenge = getChallengeById("campus-meal-rescue");
  assert.ok(challenge);
  const provenance = getProvenanceMeta(challenge.provenance);

  const html = renderToStaticMarkup(
    <ArenaThemeProvider>
      <ChallengeDetailView challenge={challenge} />
    </ArenaThemeProvider>,
  );

  assert.match(html, /Campus Surplus Meal Redistribution/);
  assert.match(html, new RegExp(provenance.label));
  assert.match(html, /Challenge Brief/);
  assert.match(html, /Expected Output/);
  assert.match(html, /Constraints/);
  assert.match(html, /Evaluation Rubric/);
  assert.match(html, /Reference Rubric/);
  assert.match(html, /100%/);
  assert.match(html, /Start Solo Sprint/);
  assert.ok(html.includes('href="/arena/campus-meal-rescue/sprint"'));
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
