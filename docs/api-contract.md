# Arena API contract — BE-01, version 1

Version 1 covers the challenge GET endpoints (BE-02), the War Room question endpoint (BE-04) and the Final Verdict endpoint (BE-06), which uses the BE-05 evaluation engine. The BE-01 JSON mock examples use a separate challenge fixture. The [captured verdict exchange](./verdict-http-example.json) uses the server catalog.

## Ownership and imports

- `src/types/arena.ts`: canonical domain types only.
- `src/contracts/arena-api.ts`: transport types, limits, persona order and HTTP error mapping; reuses domain types rather than redefining them.
- `src/contracts/arena-validation.ts`: pure validation, evidence resolution, lifecycle checks and deterministic scoring. Safe to import from either side; no React, Next.js, environment access, provider SDK or network calls.
- `docs/api-examples.json`: complete JSON request/response examples for every endpoint, a dependent follow-up, ready/completed sessions and an error. Tests validate these examples. This is documentation/test data, not the server's production catalog.

Frontend imports types with `import type` from `@/types/arena` or `@/contracts/arena-api`; use runtime validators from `@/contracts/arena-validation`. No additional dependency is needed. Zod is not a direct project dependency and was not added or imported through a transitive package.

## Trust boundary

Future server handlers must resolve `challengeId` against a **server-owned, validated catalog** and use its brief, rubric, rights labels and persona policy. A syntactically valid but absent ID is 404. Call `validateChallenge` when loading canonical content; fail internally rather than serve invalid fixtures. A `permission_verified` label records a human-verified permission decision; validation cannot prove legal rights.

POST payloads contain only session correlation ID, challenge ID, submission and answered turns. Unknown fields are rejected recursively. Clients cannot provide a rubric, weights, totals, score, next persona, provider/model selection, arbitrary roles or system prompt. Persona fields within historical questions must match server policy; the server chooses the next persona independently. Submission and transcript text remain **untrusted data**, even after validation; future fixed server prompts must delimit them as data.

The MVP contract is stateless: the client replays a bounded snapshot. `sessionId` is a correlation ID, **not an authorization token**, ownership proof or database key. Historical questions/answers are unverified client-supplied context. Shape/order/quote checks do not authenticate them or prove a session happened. Do not expose another user's practice results or claim authoritative audit history. Stronger integrity would require server-owned or signed state in a later approved task. No such infrastructure is assumed here.

## Domain model

All fields below are required unless explicitly marked optional. Array element fields are also required. Strings contain original text; validators never trim/normalize it. JSON null is allowed only where specified; omitted fields and explicit `undefined` do not substitute for null.

| Model | Fields |
| --- | --- |
| Challenge | `id`, `title`, `description`, `domain`, `difficulty`, `durationMinutes`, `context`, `expectedOutput: string[]`, `constraints: string[]`, `source`, `rubric` |
| Challenge.source | `title`, `kind: synthetic \| public \| authorized`, `rights: synthetic \| permission_verified`, `rightsNote`; optional `url` |
| Challenge.rubric | `status: simulation \| official_authorized`, `criteria: RubricCriterion[]` |
| RubricCriterion | `id`, `name`, `description`, `weight`, `scale: {min: 0, max: number}`, `levels: {score: number, description: string}[]` |
| JudgePersona | `investor`, `skeptic`, `technical_judge` — server-owned allowlist |
| PracticeSession | `id`, `challengeId`, `state`, `startedAt: string \| null`, `expiresAt: string \| null`, `submission: string \| null`, `turns: WarRoomTurn[]`, `pendingQuestion: JudgeQuestion \| null`, `verdict: FinalVerdict \| null` |
| JudgeQuestion | `turn`, `persona`, `question`, `evidence: EvidenceReference`, `intent`; optional `followUpToTurn` |
| WarRoomTurn | `question: JudgeQuestion`, `answer: string` — only answered turns belong here |
| EvidenceReference | `source: submission`, `start`, `end`, `quote`; OR `source: answer`, `turn`, `start`, `end`, `quote`. Submission evidence cannot have `turn` |
| CriterionScore | `criterionId`, `score`, `rationale`, `evidence: CriterionEvidence` |
| CriterionEvidence | `{kind: observed, references: EvidenceReference[]}` OR `{kind: missing, reason: string}`; the two variants cannot be mixed |
| FinalVerdict | `criteria: CriterionScore[]`, `totalScore`, `strengths: string[]`, `gaps: string[]`, `confidence: low \| medium \| high`, `limitations: string[]`, `highlights: EvidenceReference[]`, `actions`, `notice` |
| Improvement action | `priority`, `action`, `criterionIds: string[]` |

`intent` is a short public explanation of the question's purpose, never private reasoning. Criterion `rationale` explains the assessment/inference; `observed` references identify supplied observations, while `missing.reason` identifies insufficient evidence. External facts remain unverified unless supplied. `confidence` expresses assessment uncertainty, not a calibrated probability or a credential. Strengths/gaps may be empty when none are supported; never invent praise or defects to fill an array.

### Limits and validation

| Field/boundary | Rule |
| --- | --- |
| IDs (session, challenge, criterion) | 1..64 UTF-16 units, lowercase ASCII alphanumeric segments joined by single hyphens; pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Client-generated UUIDs with lowercase hex/hyphens fit |
| Text default | Nonblank, at most 2,000 UTF-16 units; optional means absent or valid, not null |
| Challenge | Title 120, domain 80, description 2,000, context 8,000 units; difficulty `beginner/intermediate/advanced`; duration integer 1..180 minutes |
| Source | Title 200, rightsNote 2,000 units; optional URL up to 2,000 units, HTTPS without embedded credentials. Synthetic kind requires synthetic rights and simulation rubric; public/authorized kind requires permission_verified |
| Challenge arrays | expectedOutput/constraints: 1..10 nonblank strings, each up to 2,000 units |
| Rubric | 1..10 criteria; unique IDs; name 120, description 2,000 units; integer weights 1..100, sum exactly 100 |
| Scale and levels | min exactly 0; integer max 1..100; 2..10 strictly increasing finite score anchors within scale, beginning at 0 and ending at max; each description up to 2,000 units. Actual criterion scores may be fractional |
| Submission | 1..16,000 units and nonblank after submit; sprint draft can be empty, up to 16,000 units |
| Answer | 1..4,000 units, nonblank |
| Judge question | question 1..1,000 units; intent 1..2,000; turn integer 1..4; optional followUpToTurn integer 1..3 and strictly earlier |
| Evidence | quote 1..1,000 units, nonblank; integer start ≥0, end > start; end no greater than the referenced source length; quote must exactly equal `source.slice(start, end)` |
| Verdict | All canonical criterion IDs exactly once; finite scores within their individual scales; finite total 0..100 equal to application calculation |
| Verdict details | strengths/gaps: 0..5 strings; limitations: 1..5 strings; all up to 2,000 units; observed references: 1..5 per criterion; highlights: 1..4 valid references |
| Actions | 3..5, priority consecutive 1..N in array order, text up to 2,000; 1..10 distinct canonical criterion IDs per action |
| Challenge list | 0..100 complete Challenge objects, unique IDs; no pagination/filter parameters in v1 |
| POST transport | JSON object only, `Content-Type: application/json`. Both POST endpoints enforce the 128 KiB raw UTF-8 body cap and a 10-second read deadline before JSON parsing |

Offsets are **zero-based UTF-16 indices**, end-exclusive, into exact untrimmed submission/answer text. They are not UTF-8 byte offsets or Unicode code-point offsets. For example, `"  🧪 pilot".slice(2, 4)` is `"🧪"`. No invented quotes; answer references resolve by one-based question turn. A question can cite only submission text or **earlier** answered turns, never its own/future answer. Verdict references may cite any answered turn.

The Backend computes offsets for new AI-generated evidence from a unique exact quote in the selected source. Matching preserves case, whitespace, punctuation and Unicode. Repeated quotes, including overlapping matches, are rejected. The public v1 request and response still carry `start` and `end`. Client transcript offsets are validated as supplied and invalid offsets are rejected. [AI provider draft and validation](./ai-provider.md#validation-and-failure-handling)

## Endpoints

All successes are HTTP **200**, `Content-Type: application/json`, using the payloads below without an additional envelope. Handled failures use `ApiErrorResponse`. GET takes no body or query parameters and rejects unsupported query fields with 400. The detail handler awaits the Next.js `params` promise and validates the segment decoded by Next.js. Both handlers read the same server catalog, which is validated and cached on first use. The implemented sample ID is `campus-room-pilot`.

| Endpoint | Request | Success response | Failure statuses |
| --- | --- | --- | --- |
| `GET /api/challenges` | No body/query | `{challenges: Challenge[]}`; empty list valid | 400 unsupported query, 500 |
| `GET /api/challenges/[id]` | Path `id: string`, no body/query | `{challenge: Challenge}` | 400 malformed ID/query, 404, 500 |
| `POST /api/arena/question` | `{sessionId, challengeId, submission, turns}`; 0..3 fully answered turns | `{sessionId, challengeId, mode: live \| mock, question: JudgeQuestion}` | 400, 404, 409, 413, 415, 429, 500, 502, 503, 504 |
| `POST /api/arena/verdict` | Same fields; exactly 4 fully answered turns | `{sessionId, challengeId, mode: live \| mock, verdict: FinalVerdict}` | 400, 404, 409, 413, 415, 429, 500, 502, 503, 504 |

The JSON error envelope applies once a request reaches a handler. Next.js can reject malformed URL encoding before dispatch, for example `/api/challenges/%FF` returns a framework-generated HTML 400. Encode one path segment with `encodeURIComponent(id)` and check the response content type before parsing JSON.

Every POST field is required. `turns: []` is required for the initial question. `mode` is server-owned configuration returned on each AI response; Frontend must visibly label `mock` as **Simulated AI**. No automatic fallback from live errors to mock success. Response session/challenge IDs must equal the request's IDs.

### War Room turn policy

| Turn | Persona | Evidence requirement |
| --- | --- | --- |
| 1 | investor | Submission claim |
| 2 | investor | `followUpToTurn: 1`, evidence source `answer`, `turn: 1` |
| 3 | skeptic | `followUpToTurn: 2`, evidence source `answer`, `turn: 2` |
| 4 | technical_judge | `followUpToTurn: 3`, evidence source `answer`, `turn: 3` |

Each generated question after turn 1 cites the immediately preceding answer. The BE-01 input validator still accepts prior turns allowed by the v1 contract. This keeps existing transcripts compatible. The server resolves the canonical brief and rubric, then builds one prompt with the submission and compact question/answer history. Turns 1 and 3 use FAST with an engine output target of 640 tokens. Turns 2 and 4 use REASONING with a target of 1,024 tokens. The Anthropic transport adds a thinking allowance. The provider deadline defaults to 30 seconds and is configurable by purpose. One attempt is the default. Stage durations and prompt byte counts are recorded on the server. [Timeout and provider settings](./ai-provider.md#timeout-policy) · [Retry policy](./ai-provider.md#retry-policy)

The engine checks quote resolution, turn order, persona and repeated question text after case and punctuation normalization. Semantic repetition and depth of reasoning still require evaluation with live responses. Hosted live use requires abuse and spend controls. Client history remains an unverified snapshot even after validation.

The client can store the response question as `pendingQuestion`. After the student answers, append `{question, answer}` to `turns`, clear `pendingQuestion`, and send the full updated snapshot for the next question. Preserve the exact submitted text and existing answers. After four answered turns the question endpoint returns `409` and the snapshot is eligible for verdict.

### Final Verdict

Send the same four request fields to `POST /api/arena/verdict` after the fourth answer. The handler checks the catalog ID, submission, ordered turns, canonical personas and exact evidence references before it invokes evaluation. Four valid answered turns qualify the snapshot for the engine's `examining` context. There is no client `state` field. The server then validates the outgoing `VerdictResponse` and responds with `Cache-Control: no-store`.

For each score row, join `verdict.criteria[].criterionId` to `challenge.rubric.criteria[].id` from `GET /api/challenges/[id]` to display the criterion name, weight and scale. Display the server's `verdict.totalScore` and practice notice. In mock mode, show **Simulated AI** and treat the placeholder scores as demonstrations of the format. After success the client can store `verdict` and advance the local session to `completed`. Short duplicate suppression applies to both Arena POST endpoints in the same process. A submission can be evaluated again after the cooldown, on another instance or after a restart. [Protection scope](./security.md#duplicate-requests-and-session-integrity)

### Errors

| HTTP | `error.code` | Meaning |
| --- | --- | --- |
| 400 | INVALID_JSON / VALIDATION_ERROR | Malformed or incomplete body / wrong shape, unsupported fields, bounds, ordering or evidence |
| 404 | CHALLENGE_NOT_FOUND | Well-formed ID absent from canonical catalog |
| 409 | INVALID_SESSION_STATE | Question after four answers, verdict before four answers, or illegal lifecycle transition |
| 413 | PAYLOAD_TOO_LARGE | Raw request body exceeds 128 KiB |
| 415 | UNSUPPORTED_MEDIA_TYPE | Unsupported Content-Type |
| 429 | RATE_LIMITED | Local request rate, AI concurrency, hourly generation allowance, duplicate snapshot or fingerprint capacity, or upstream rate limit |
| 502 | AI_OUTPUT_INVALID | Provider output fails structural/contextual validation |
| 503 | AI_UNAVAILABLE | Provider missing/unconfigured or temporarily unavailable |
| 504 | AI_TIMEOUT | Provider exceeded bounded deadline |
| 500 | INTERNAL_ERROR | Sanitized unexpected failure or invalid server-owned fixture |

The error body has shape `{error: {code, message, issues?, retryAfterSeconds?}}`. `code` comes from the allowlist and `message` is nonblank and at most 300 units. Optional `issues` contains 1..20 `{path, message}` entries (path ≤200, message ≤300 units). The optional integer `retryAfterSeconds` is 1..3,600 and applies to `RATE_LIMITED` and `AI_UNAVAILABLE`. Local limits return a matching `Retry-After` header and `retryAfterSeconds`. Both Arena POST endpoints attach a server-generated `X-Request-ID` and `Cache-Control: no-store` to handled responses.

Validation helpers return internal `{ok: true, value}` or `{ok: false, code, issues}` results. The verdict handler returns allowlisted error codes and messages, with `AI_OUTPUT_INVALID` and HTTP 502 for invalid provider output. Output validation failures do not trigger retries.

### JSON examples

Initial `POST /api/arena/question` request (matches `questionRequest` in the JSON file):

```json
{
  "sessionId": "demo-session-01",
  "challengeId": "campus-booking",
  "submission": "We will test a campus booking prototype with 20 volunteers.",
  "turns": []
}
```

Error response, HTTP 404:

```json
{
  "error": {
    "code": "CHALLENGE_NOT_FOUND",
    "message": "Challenge not found."
  }
}
```

Complete mock JSON for **all four endpoint responses**, the follow-up request/response and the four-turn verdict request/response is in [api-examples.json](./api-examples.json). The mock `campus-booking` ID belongs to the examples. Use `/api/challenges` to discover IDs in the running server catalog. Use the provided verdict fixture when a Frontend mock needs a verdict.

```ts
import examples from "../../docs/api-examples.json"; // Adjust relative path to your mock file.
import type { QuestionResponse } from "@/contracts/arena-api";
import { validateChallenge, validateQuestionRequest, validateQuestionResponse } from "@/contracts/arena-validation";

const checkedChallenge = validateChallenge(examples.challengeDetailResponse.challenge);
if (!checkedChallenge.ok) throw new Error("Invalid mock challenge");
const mockCatalog = [checkedChallenge.value]; // Local mock only, never a client-supplied server catalog.
const request = validateQuestionRequest(examples.questionRequest, mockCatalog);
if (!request.ok) throw new Error("Invalid mock request");
const response = validateQuestionResponse(examples.questionResponse, request.value, mockCatalog);
if (!response.ok) throw new Error("Invalid mock response");
const payload: QuestionResponse = response.value;
// Render payload.question and label payload.mode === "mock" as Simulated AI.
```

### Manual War Room smoke test in PowerShell

Start the app on loopback with the process explicitly set to mock mode in a dedicated PowerShell window:

```powershell
$env:AI_MODE = 'mock'
npm run dev -- --hostname 127.0.0.1 --port 3204
```

From a second PowerShell window, generate the first question and pass it back with an answer:

```powershell
$url = 'http://127.0.0.1:3204/api/arena/question'
$request = @{
  sessionId = 'war-room-demo'
  challengeId = 'campus-room-pilot'
  submission = 'We expect to reduce room conflicts by 50%.'
  turns = @()
}
$first = Invoke-RestMethod -Uri $url -Method Post -ContentType 'application/json' -Body ($request | ConvertTo-Json -Depth 10)
$first | ConvertTo-Json -Depth 10
$request.turns = @(@{ question = $first.question; answer = 'We will measure successful bookings.' })
$followUp = Invoke-RestMethod -Uri $url -Method Post -ContentType 'application/json' -Body ($request | ConvertTo-Json -Depth 10)
$followUp | ConvertTo-Json -Depth 10
```

Expect `mode: "mock"` and turn 2 with `followUpToTurn: 1`. Its quote should be `We will measure successful bookings.` and the question should ask about the denominator. Change that answer to `We did not verify club participation.` and send the second request again to compare. Stop the server and close its dedicated PowerShell window when finished.

### Manual Final Verdict smoke test in PowerShell

Start a dedicated PowerShell 7 window in the repository, set mock mode for this process, and start the production server on loopback:

```powershell
$env:AI_MODE = 'mock'
npm run build
npm run start -- --hostname 127.0.0.1 --port 3206
```

Run the following in a second PowerShell 7 window. It discovers the challenge, joins the scorecard to the canonical rubric and verifies the early verdict error before completing turn four.

```powershell
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3206'
$challengeId = 'campus-room-pilot'
$catalog = Invoke-RestMethod -Uri "$base/api/challenges"
if ($challengeId -notin $catalog.challenges.id) { throw 'Challenge missing from catalog.' }
$challenge = (Invoke-RestMethod -Uri "$base/api/challenges/$challengeId").challenge
$question = @{ Uri = "$base/api/arena/question"; Method = 'Post'; ContentType = 'application/json' }
$verdict = @{ Uri = "$base/api/arena/verdict"; Method = 'Post'; ContentType = 'application/json' }
$request = [ordered]@{
    sessionId = 'verdict-api-demo'
    challengeId = $challengeId
    submission = 'We expect to reduce room conflicts by 50%.'
    turns = @()
}
$answers = @(
    'We will measure successful bookings.'
    'We will compare completed requests with all requests.'
    'We would investigate changes in demand across weeks.'
    'We would switch to the manual room spreadsheet.'
)
for ($i = 0; $i -lt $answers.Count; $i++) {
    if ($i -eq 3) {
        $early = Invoke-WebRequest @verdict -Body ($request | ConvertTo-Json -Depth 12) -SkipHttpErrorCheck
        if ($early.StatusCode -ne 409 -or
            ($early.Content | ConvertFrom-Json).error.code -ne 'INVALID_SESSION_STATE') {
            throw 'Expected HTTP 409 with INVALID_SESSION_STATE after three answers.'
        }
    }
    $next = Invoke-RestMethod @question -Body ($request | ConvertTo-Json -Depth 12)
    if ($next.mode -ne 'mock' -or $next.question.turn -ne ($i + 1)) {
        throw 'Expected the next mock turn.'
    }
    $request.turns += @{ question = $next.question; answer = $answers[$i] }
}
$requestJson = $request | ConvertTo-Json -Depth 12
$http = Invoke-WebRequest @verdict -Body $requestJson
$result = $http.Content | ConvertFrom-Json
if ($http.StatusCode -ne 200 -or $http.Headers['Cache-Control'] -ne 'no-store' -or
    $result.mode -ne 'mock' -or $result.challengeId -ne $challengeId -or
    $result.sessionId -ne $request.sessionId) {
    throw 'Expected an uncached HTTP 200 mock verdict for this session and challenge.'
}
if ($result.verdict.criteria.Count -ne $challenge.rubric.criteria.Count) {
    throw 'Scorecard criterion count does not match the rubric.'
}
$weighted = 0
foreach ($criterion in $challenge.rubric.criteria) {
    $matches = @($result.verdict.criteria | Where-Object { $_.criterionId -eq $criterion.id })
    if ($matches.Count -ne 1) { throw "Expected exactly one score for $($criterion.id)." }
    $score = $matches[0].score
    if ($score -lt $criterion.scale.min -or $score -gt $criterion.scale.max) {
        throw "Score outside rubric range for $($criterion.id)."
    }
    $weighted += ($score / $criterion.scale.max) * $criterion.weight
}
$expected = [Math]::Round($weighted, 2, [MidpointRounding]::AwayFromZero)
if ($result.verdict.totalScore -ne $expected) { throw 'Weighted score mismatch.' }
$requestJson
$result | ConvertTo-Json -Depth 12
```

Expect HTTP 409 with `INVALID_SESSION_STATE` after three answers and HTTP 200 with `mode: "mock"` after four. The mock scorecard contains three placeholder scores of 0/5 and a total of 0/100. For a fresh run, change `sessionId` or wait for the duplicate cooldown. Stop the server with Ctrl+C and close the dedicated window when finished. The [captured HTTP exchange](./verdict-http-example.json) contains the full request and response from this run. The nonzero score in the [engine example](./evaluation.md#example) comes from an injected test fixture.

## Session lifecycle

`ready → sprinting → submitted → examining → completed`

| State | Invariants |
| --- | --- |
| ready | startedAt/expiresAt/submission null, empty turns, no pending question or verdict |
| sprinting | Valid start/deadline, draft string may be empty, no War Room data; draft edits remain in this state |
| submitted | Nonblank frozen submission, empty turns, no pending question/verdict |
| examining | Frozen submission, 0..4 answered turns, optional next pending question; no verdict; after four answers no pending question |
| completed | Exactly four answered turns, no pending question, valid evidence-grounded verdict |

UTC timestamps must exactly match `YYYY-MM-DDTHH:mm:ss.sssZ`; deadline equals start plus canonical challenge duration. Deadline belongs to Solo Sprint and does not prevent subsequent War Room work. This contract does not authenticate the client timer or verify actual submission time. Resume keeps the same timestamps; there is no paused lifecycle state or deadline extension in this contract.

`canTransition` permits only the four forward edges. `validateSessionTransition` validates both snapshots, rejects skipped/backward/self state changes, and freezes identity, timestamps after start, submitted text and answered history across lifecycle changes. Same-state draft edits or pending-question/answer updates are not lifecycle changes: use `validatePracticeSession` for shape/invariants and preserve existing history in the session owner. That helper alone does not prove append-only updates across two snapshots. Failures keep the existing state/draft for retry; they do not create an `error` state. Improve/retry starts a **new** session ID rather than reopening completed history. No reducer or session endpoint is implemented here.

## Deterministic scoring

Each rubric has min=0. Compute `sum((criterion.score / criterion.scale.max) * criterion.weight)`, then round the final sum once to two decimals with `Math.round((sum + Number.EPSILON) * 100) / 100`. Do not round each criterion contribution. `calculateWeightedTotal` rejects invalid rubric, non-finite/out-of-range scores, duplicates, missing or unknown criterion IDs. Score order does not matter.

In the BE-01 mock example: evidence `2/5 × 60 = 24`, feasibility `3/5 × 40 = 24`, total **48/100**. The [BE-05 evaluation engine](./evaluation.md) rejects model-supplied totals and computes `totalScore` against the canonical rubric before attaching the practice notice. `validateVerdictResponse` rejects incorrectly computed public totals. A `missing` marker identifies insufficient evidence and the rationale must justify the score.

`notice` must equal `AI-assisted practice, not an official contest result.` Frontend may display an additional translation while retaining the practice/simulation meaning. None of these scores is an official contest result or recruiter credential.

## Verification scope

`tests/arena-contracts.test.tsx` validates JSON mocks and domain rules. `tests/challenges.test.tsx` covers the catalog and GET handlers. `tests/war-room.test.tsx` covers the question handler with mocks and stubs. `tests/evaluation.test.tsx` verifies the internal verdict engine. `tests/verdict-api.test.tsx` covers the handler with a full mock War Room session, a nonzero total through a stubbed provider and safe HTTP errors. `tests/arena-protection.test.tsx` covers limits, concurrent requests, body validation and prompt and error boundaries. Hosted rate and spend controls and live evaluation quality remain pending.
