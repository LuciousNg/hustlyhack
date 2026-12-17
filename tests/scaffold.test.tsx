import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../src/app/page";
import ArenaPage from "../src/app/arena/page";
import { SiteHeader } from "../src/components/site-header";

test("home offers a real Arena destination and discloses scaffold limitations", () => {
  const html = renderToStaticMarkup(<HomePage />);
  assert.match(html, /<h1\b[^>]*>Prepare to defend your work\.<\/h1>/);
  assert.match(html, /href="\/arena"/);
  assert.match(html, /not implemented yet/);
});

test("Arena renders the challenge catalog and discloses that AI is not active", () => {
  const html = renderToStaticMarkup(<ArenaPage />);
  assert.match(html, /<h1\b[^>]*>Arena<\/h1>/);
  assert.match(html, /Campus Surplus Meal Redistribution/);
  assert.match(html, /does not run AI/);
  assert.match(html, /href="\/"/);
});

test("shared navigation exposes both implemented routes with an accessible name", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  assert.match(html, /<nav aria-label="Main navigation"/);
  assert.match(html, /href="\/"/);
  assert.match(html, /href="\/arena"/);
});
