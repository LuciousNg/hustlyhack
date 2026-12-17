import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../src/app/page";
import ArenaPage from "../src/app/arena/page";
import { SiteHeader } from "../src/components/site-header";

test("home links to Arena and explains the practice scope", () => {
  const html = renderToStaticMarkup(<HomePage />);
  assert.match(html, /<h1\b[^>]*>Defend your pitch\.<\/h1>/);
  assert.match(html, /href="\/arena"/);
  assert.match(html, /href="#workflow"/);
  assert.match(html, /id="workflow"/);
  assert.match(html, /Sample preview/);
  assert.match(html, /Evidence gap/);
  assert.match(html, /Review your scorecard/);
});

test("sample judge tabs link to their panels and use the booking rubric", () => {
  const html = renderToStaticMarkup(<HomePage />);
  for (const id of ["investor", "skeptic", "technical"]) {
    assert.ok(html.includes(`aria-controls="preview-${id}"`));
    assert.ok(html.includes(`id="preview-${id}"`));
  }
  assert.equal(html.match(/aria-selected="true"/g)?.length, 1);
  assert.match(html, /Problem and evidence[^]*25% weight/);
  assert.match(html, /Measurement and decision[^]*40% weight/);
  assert.match(html, /Feasibility and safeguards[^]*35% weight/);
});

test("Arena distinguishes War Room and sprint-only challenges", () => {
  const html = renderToStaticMarkup(<ArenaPage />);
  assert.match(html, /<h1\b[^>]*>Arena<\/h1>/);
  assert.match(html, /Campus Surplus Meal Redistribution/);
  assert.match(html, /Campus Room Booking Pilot/);
  assert.match(html, /Sprint only/);
  assert.match(html, /href="\/"/);
});

test("shared navigation exposes both implemented routes with an accessible name", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  assert.match(html, /<nav aria-label="Main navigation"/);
  assert.match(html, /href="\/"/);
  assert.match(html, /href="\/arena"/);
});
