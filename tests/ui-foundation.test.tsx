import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ArenaThemeProvider } from "../src/components/arena-theme-provider";
import {
  Badge,
  Button,
  Card,
  Dialog,
  ErrorState,
  Input,
  LoadingState,
  Textarea,
} from "../src/components/ui";

test("foundational UI components render with Astryx theme provider", () => {
  const html = renderToStaticMarkup(
    <ArenaThemeProvider>
      <Card>
        <Badge label="Investor" tone="investor" />
        <Badge label="Skeptic" tone="skeptic" />
        <Badge label="Technical Judge" tone="technical" />
        <Badge label="Ready" tone="success" />
        <Button label="Submit draft" variant="primary" />
        <Input label="Challenge ID" value="c-1" onChange={() => {}} />
        <Textarea label="Draft response" value="Draft text" onChange={() => {}} />
        <LoadingState label="Evaluating" detail="Checking rubric" showSkeleton />
        <ErrorState
          title="Provider timeout"
          message="Request timed out. Your draft is preserved."
          onRetry={() => {}}
        />
        <Dialog isOpen={false} onOpenChange={() => {}} title="Preview">
          <p>Dialog body</p>
        </Dialog>
      </Card>
    </ArenaThemeProvider>,
  );

  assert.match(html, /Investor/);
  assert.match(html, /Skeptic/);
  assert.match(html, /Technical Judge/);
  assert.match(html, /Submit draft/);
  assert.match(html, /Challenge ID/);
  assert.match(html, /Draft response/);
  assert.match(html, /role="status"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /Try again/);
});
