import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHustlyspaceMetadata } from "../src/contracts/hustlyspace-integration";
import { getChallengeRepository } from "../src/lib/challenge-repository";
import { resolveHustlyspaceNavigation } from "../src/lib/hustlyspace-integration";

const base = {
  source: "hustlyspace",
  competitionRef: "demo-hackathon-01",
  competitionType: "hackathon",
};
const catalog = getChallengeRepository().listChallenges();
const noTarget = { selectedChallengeId: null, returnHref: null };

function resolve(fields: Record<string, string> = {}) {
  return resolveHustlyspaceNavigation(new URLSearchParams({ ...base, ...fields }), catalog);
}

test("valid navigation metadata keeps case and builds a fixed-origin public competition link", () => {
  const resolved = resolve({ competitionShortCode: "Demo-Cup_01", challengeId: "campus-room-pilot", lang: "vi", theme: "dark" });
  assert.equal(resolved.status, "valid");
  if (resolved.status !== "valid") assert.fail("Expected validated metadata");
  assert.deepEqual(resolved.metadata, {
    ...base, challengeId: "campus-room-pilot", competitionShortCode: "Demo-Cup_01", lang: "vi", theme: "dark",
  });
  assert.equal(resolved.selectedChallengeId, "campus-room-pilot");
  assert.equal(resolved.returnHref, "https://www.hustlyspace.com/c/Demo-Cup_01");
  assert.equal(resolve({ competitionShortCode: "A".repeat(64) }).returnHref, `https://www.hustlyspace.com/c/${"A".repeat(64)}`);
});

test("missing metadata falls back to the catalog and an absent short code leaves the return link empty", () => {
  assert.deepEqual(resolveHustlyspaceNavigation(new URLSearchParams(), catalog), { status: "absent", ...noTarget });
  for (const field of Object.keys(base)) {
    const params = new URLSearchParams(base);
    params.delete(field);
    assert.deepEqual(resolveHustlyspaceNavigation(params, catalog), { status: "invalid", ...noTarget });
  }
  assert.equal(resolve().selectedChallengeId, "campus-room-pilot");
  assert.equal(resolve().returnHref, null);
});

test("empty, oversized, unsupported and repeated metadata falls back without echoing input", () => {
  const invalidFields: Record<string, string>[] = [
    { source: "Hustlyspace" }, { competitionType: "unknown" }, { competitionRef: "" },
    { competitionRef: "x".repeat(65) }, { challengeId: "Bad ID" }, { challengeId: "x".repeat(65) },
    { competitionShortCode: "" }, { competitionShortCode: "A".repeat(65) }, { lang: "fr" }, { theme: "blue" },
  ];
  for (const fields of invalidFields) {
    assert.deepEqual(resolve(fields), { status: "invalid", ...noTarget });
  }
  for (const [key, value] of Object.entries({ ...base, challengeId: "campus-room-pilot", competitionShortCode: "Demo01", lang: "en", theme: "system" })) {
    const params = new URLSearchParams({ ...base, [key]: value });
    params.append(key, value);
    assert.deepEqual(parseHustlyspaceMetadata(params), { status: "invalid" });
  }
});

test("default and explicit candidates must exist in the supplied catalog", () => {
  for (const competitionType of ["case-competition", "pitch-startup", "debate-mun", "research-paper"]) {
    assert.equal(resolve({ competitionType }).selectedChallengeId, null);
    assert.equal(resolve({ competitionType, challengeId: "campus-room-pilot" }).selectedChallengeId, "campus-room-pilot");
  }
  const missing = resolve({ challengeId: "missing-demo-challenge", competitionShortCode: "Demo01" });
  assert.equal(missing.selectedChallengeId, null);
  assert.equal(missing.returnHref, "https://www.hustlyspace.com/c/Demo01");
  assert.equal(resolveHustlyspaceNavigation(new URLSearchParams(base), []).selectedChallengeId, null);
});

test("return navigation ignores unrecognized destinations and rejects short codes outside one allowed segment", () => {
  assert.equal(resolve({ returnUrl: "https://example.invalid" }).returnHref, null);
  const resolved = resolve({ competitionShortCode: "Demo01", returnUrl: "https://example.invalid", origin: "https://example.invalid" });
  assert.equal(resolved.returnHref, "https://www.hustlyspace.com/c/Demo01");
  assert.doesNotMatch(JSON.stringify(resolved), /example\.invalid/);
  for (const competitionShortCode of [
    "https://example.invalid", "//example.invalid", "../projects", "..", "/projects",
    "x\\admin", "x@y", "x?y", "x#y", "x\n", "%2Fprojects", "đề-thi",
  ]) {
    assert.deepEqual(resolve({ competitionShortCode }), { status: "invalid", ...noTarget });
  }
  const encodedPath = new URLSearchParams(base);
  const raw = `${encodedPath}&competitionShortCode=%2fprojects`;
  assert.deepEqual(resolveHustlyspaceNavigation(new URLSearchParams(raw), catalog), { status: "invalid", ...noTarget });
});
