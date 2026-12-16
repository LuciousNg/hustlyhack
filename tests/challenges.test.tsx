import assert from "node:assert/strict";
import { test } from "node:test";
import { GET as getList } from "../src/app/api/challenges/route";
import { GET as getDetail } from "../src/app/api/challenges/[id]/route";
import { validateApiErrorResponse, validateChallengeResponse, validateChallengesResponse } from "../src/contracts/arena-validation";
import { createChallengeRepository, getChallengeRepository } from "../src/lib/challenge-repository";

const endpoint = "http://localhost/api/challenges";
const repository = getChallengeRepository();
const [challenge] = repository.listChallenges();

test("repository lists the canonical challenge and looks up its rubric by ID", () => {
  assert.ok(challenge);
  assert.equal(challenge.source.kind, "synthetic");
  assert.equal(challenge.rubric.status, "simulation");
  assert.deepEqual(repository.findChallenge(challenge.id), challenge);
  assert.deepEqual(repository.findRubric(challenge.id), challenge.rubric);
  assert.equal(repository.findChallenge("unknown"), undefined);
  assert.equal(repository.findRubric("unknown"), undefined);
  const copy = repository.findRubric(challenge.id)!;
  copy.criteria[0].weight = 1;
  assert.deepEqual(repository.findRubric(challenge.id), challenge.rubric);
});

test("repository rejects the entire catalog on missing fields, out-of-range duration or duplicate IDs", () => {
  const { title, ...missingTitle } = challenge;
  assert.ok(title);
  for (const invalid of [[challenge, missingTitle], [{ ...challenge, id: "Bad ID" }], [{ ...challenge, durationMinutes: 181 }], [challenge, challenge]]) {
    assert.throws(() => createChallengeRepository(invalid), /Invalid challenge catalog/);
  }
});

test("repository rejects invalid rubric weights and score anchors", () => {
  const [first, ...rest] = challenge.rubric.criteria;
  for (const invalid of [{ ...first, weight: first.weight - 1 }, { ...first, levels: [{ score: 0, description: "Zero" }, { score: 6, description: "Outside scale" }] }]) {
    assert.throws(() => createChallengeRepository([{ ...challenge, rubric: { ...challenge.rubric, criteria: [invalid, ...rest] } }]), /Invalid challenge catalog/);
  }
});

test("GET list and detail return consistent JSON matching the BE-01 contract", async () => {
  const list = getList(new Request(endpoint));
  const detail = await getDetail(new Request(`${endpoint}/${challenge.id}`), { params: Promise.resolve({ id: challenge.id }) });
  for (const response of [list, detail]) {
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/);
  }
  const listBody = await list.json();
  const detailBody = await detail.json();
  assert.ok(validateChallengesResponse(listBody).ok);
  assert.ok(validateChallengeResponse(detailBody, challenge.id).ok);
  assert.deepEqual(listBody.challenges.find((entry: { id: string }) => entry.id === challenge.id), detailBody.challenge);
});

test("GET rejects unsupported queries and invalid IDs and distinguishes unknown IDs", async () => {
  const cases = [
    [getList(new Request(`${endpoint}?domain=product`)), 400, "VALIDATION_ERROR"],
    [await getDetail(new Request(`${endpoint}/${challenge.id}?filter=`), { params: Promise.resolve({ id: challenge.id }) }), 400, "VALIDATION_ERROR"],
    [await getDetail(new Request(`${endpoint}/Bad%20ID`), { params: Promise.resolve({ id: "Bad ID" }) }), 400, "VALIDATION_ERROR"],
    [await getDetail(new Request(`${endpoint}/unknown`), { params: Promise.resolve({ id: "unknown" }) }), 404, "CHALLENGE_NOT_FOUND"],
  ] as const;
  for (const [response, status, code] of cases) {
    const checked = validateApiErrorResponse(await response.json());
    assert.equal(response.status, status);
    assert.ok(checked.ok);
    assert.equal(checked.value.error.code, code);
  }
});

test("unexpected handler errors expose only the public 500 response", async () => {
  const response = await getDetail(new Request(`${endpoint}/${challenge.id}`), { params: Promise.reject(new Error("internal details")) });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: { code: "INTERNAL_ERROR", message: "Challenge data is temporarily unavailable." } });
});
