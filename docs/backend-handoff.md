# Backend handoff for Frontend

The four Backend endpoints support Frontend integration in mock mode. The v1 contract and existing validators remain the source of truth. Use same-origin relative paths and inspect the JSON envelope, HTTP status and returned `mode`. This handoff uses the `campus-room-pilot` catalog fixture. [API contract v1](./api-contract.md)

## Challenge catalog and detail

| Request | HTTP 200 body | Handled failures |
| --- | --- | --- |
| `GET /api/challenges` | `{ "challenges": Challenge[] }`, with complete challenge objects. `[]` is valid | `400 VALIDATION_ERROR` for unsupported query parameters, `500 INTERNAL_ERROR` |
| `GET /api/challenges/campus-room-pilot` | `{ "challenge": Challenge }`, the same object as in the list | `400 VALIDATION_ERROR` for an invalid ID or query parameters, `404 CHALLENGE_NOT_FOUND` for an unknown valid ID, `500 INTERNAL_ERROR` |

Both GETs use the local catalog. Send them without a body or query parameters. Encode the detail ID as one URL segment using `encodeURIComponent(id)`. Render the title, context, requirements, constraints, source and rights labels, and rubric. The sample is synthetic with `rubric.status: "simulation"`. Run these against a local mock server from a second PowerShell window to print the full canonical response examples. [Start the mock server](./backend-testing.md#manual-smoke-test-in-windows-powershell)

```powershell
$base = 'http://127.0.0.1:3206'
Invoke-RestMethod "$base/api/challenges" | ConvertTo-Json -Depth 12
Invoke-RestMethod "$base/api/challenges/campus-room-pilot" | ConvertTo-Json -Depth 12
```

`challengeListResponse` and `challengeDetailResponse` in the shared JSON examples show complete v1 success bodies for a separate synthetic catalog. Keep that catalog and its IDs together when using those fixtures offline. [Shared examples](./api-examples.json)

## War Room

Keep session state in the Frontend. Create a lowercase ID, such as `crypto.randomUUID()`, when starting a new practice session. IDs have at most 64 characters and consist of lowercase ASCII letters or digits in segments joined by single hyphens. The local lifecycle is `ready → sprinting → submitted → examining → completed`. The sprint deadline governs preparation. War Room starts after a nonblank submission is frozen, and the same submission is sent on every subsequent POST.

Send `POST /api/arena/question` with `Content-Type: application/json`. The four fields below are all required. `state`, `pendingQuestion`, `rubric`, `score` and a requested persona are outside the POST shape. The submission is limited to 16,000 UTF-16 units and each nonblank answer to 4,000. The serialized request also has a 128 KiB UTF-8 cap.

```json
{
  "sessionId": "verdict-api-demo",
  "challengeId": "campus-room-pilot",
  "submission": "We expect to reduce room conflicts by 50%.",
  "turns": []
}
```

The first mock question from the captured session has this response shape.

```json
{
  "sessionId": "verdict-api-demo",
  "challengeId": "campus-room-pilot",
  "mode": "mock",
  "question": {
    "turn": 1,
    "persona": "investor",
    "question": "What evidence would justify investing pilot resources in the claim “We expect to reduce room conflicts by 50%.”?",
    "evidence": {
      "source": "submission",
      "start": 0,
      "end": 42,
      "quote": "We expect to reduce room conflicts by 50%."
    },
    "intent": "Simulated question to probe a submission claim."
  }
}
```

1. On HTTP 200, verify the response session and challenge IDs and store `question` as the pending question. The [`validateQuestionResponse`](../src/contracts/arena-validation.ts) helper accepts the response, exact request snapshot and canonical catalog.
2. When the user answers, append `{ question: pendingQuestion, answer }` to `turns` and clear the pending question locally. Preserve the original question object and exact submission and answer strings. For Turn 2, send the same four request fields with `turns: [fixture.request.turns[0]]` from the captured fixture. For Turns 3 and 4, send the first two and three answered turns respectively. In the UI, always use the actual questions and answers from that session. [Captured sequence](./verdict-http-example.json)
3. Use the server-selected persona and turn number. New questions after Turn 1 cite the immediately preceding answer and provide `followUpToTurn`.

| Turn | `persona` | Evidence and follow-up |
| --- | --- | --- |
| 1 | `investor` | Submission |
| 2 | `investor` | Answer 1, `followUpToTurn: 1` |
| 3 | `skeptic` | Answer 2, `followUpToTurn: 2` |
| 4 | `technical_judge` | Answer 3, `followUpToTurn: 3` |

When `turns.length === 4`, every turn has a nonblank answer, and the local pending question is cleared, call the verdict endpoint. A fifth question on that valid snapshot receives `409 INVALID_SESSION_STATE`. A verdict request with fewer than four otherwise valid answered turns receives the same code.

For evidence highlighting, `start` and `end` are zero-based UTF-16 offsets with an exclusive end. The source is the exact submission for `source: "submission"`, or `turns[evidence.turn - 1].answer` for `source: "answer"`. The slice must equal `quote`. Preserve whitespace and Unicode when storing or rendering source text. Render questions, quotes and feedback as text.

## Final Verdict

Send `POST /api/arena/verdict` with the same four fields and all four answered turns. On HTTP 200, verify the v1 result against the sent snapshot and exact challenge, store `verdict`, and transition to `completed`. For a complete request and response example, use the checked-in capture. It contains every criterion, rationale, evidence marker, strength, gap, confidence, limitation, highlight, action and practice notice returned by the mock endpoint. [Full request and response JSON](./verdict-http-example.json)

```powershell
$example = Get-Content -Raw docs/verdict-http-example.json | ConvertFrom-Json -AsHashtable
$example.request | ConvertTo-Json -Depth 16
$example.response | ConvertTo-Json -Depth 16
```

| Render | Field or lookup |
| --- | --- |
| Criterion label, weight and scale | Join `verdict.criteria[].criterionId` to `challenge.rubric.criteria[].id` |
| Criterion assessment | `score`, `rationale` and either `evidence.references` for `observed`, or `evidence.reason` for `missing` |
| Weighted total | Display Backend's `verdict.totalScore` out of 100. Backend sums `score / scale.max × weight` and rounds once to two decimal places |
| Improvement plan | Display the 3–5 `actions` in priority order. Resolve `criterionIds` to rubric labels |
| Qualification | Display `confidence`, `limitations` and `notice`, including “AI-assisted practice, not an official contest result.” |

The mock capture has placeholder criterion scores at the rubric minima, a total of `0`, and explicit missing evidence. An observed reference or highlight uses the same exact text slicing rule as a question. [Evidence and scoring contract](./api-contract.md#deterministic-scoring)

## Errors and loading states

Handled errors return `{ "error": { "code": "…", "message": "…" } }` with optional `issues` and `retryAfterSeconds`. For example, the challenge detail endpoint returns this for a well-formed unknown ID.

```json
{
  "error": {
    "code": "CHALLENGE_NOT_FOUND",
    "message": "Challenge not found."
  }
}
```

| HTTP | v1 code | Frontend behavior |
| --- | --- | --- |
| 400 | `INVALID_JSON`, `VALIDATION_ERROR` | Keep the draft. Correct JSON, IDs, field limits or snapshot shape. A missed body-read deadline also maps to `INVALID_JSON` |
| 404 | `CHALLENGE_NOT_FOUND` | Keep the session data and refresh the catalog before selecting another challenge |
| 409 | `INVALID_SESSION_STATE` | Check the local stage and count of answered turns before offering the appropriate action |
| 413 | `PAYLOAD_TOO_LARGE` | Explain the body limit and keep the draft. Offer a new session if a frozen submission needs editing |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Send JSON with the correct `Content-Type` |
| 429 | `RATE_LIMITED` | Respect `Retry-After` or `error.retryAfterSeconds` when present. Local limits provide both. Upstream rate limiting may omit the hint |
| 500 | `INTERNAL_ERROR` | Show a recoverable error and keep the snapshot. Share the request ID when reporting the issue |
| 502 | `AI_OUTPUT_INVALID` | Show the failed generation. Keep the exact request snapshot |
| 503 | `AI_UNAVAILABLE` | Show service unavailable. Configuration, auth, connection and upstream failures may map here |
| 504 | `AI_TIMEOUT` | Explain that the AI deadline expired. Preserve the attempted action and offer a user-controlled retry when appropriate |

Check content type before parsing. Framework, hosting and network failures can arrive without the v1 JSON envelope. Both handled Arena POST routes attach `X-Request-ID` and `Cache-Control: no-store`.

- Keep one generation action in flight per session and disable the matching control while it is pending. A successful response advances the UI once. A network loss or client deadline leaves the upstream outcome uncertain.
- Preserve the exact snapshot, including the submission and answered turns, after a failure. Keep a pending question or answer draft locally where applicable. A retry sends the same attempted action and snapshot after the user chooses to retry. The server can reject an identical replay with `429` while it is running or during its success cooldown. It does not return the original response for a duplicate.
- Honor rate-limit delays, use a recoverable loading/error state, and keep retry explicitly user-controlled. If an API call fails, retain user data and wait for a valid server response before adding a question or score.
- Use `mode` from each successful response. Show **Simulated AI** for `mock` and label the verdict as practice feedback in both modes. A live error remains an error. The local mock mode is selected by server configuration.

Use the shared types in `src/contracts/arena-api.ts` and `src/types/arena.ts`. The v1 validators can run on either side. Display practice results against the exact challenge rubric used for the session. Hosted timeout and access requirements are covered separately. [Deployment readiness](./deployment.md)
