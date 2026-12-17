# Backend end-to-end testing

## Automated checks

Run from the repository root with Node.js 24 and npm 11. The commands below work in Windows PowerShell.

```powershell
npm test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
git diff --check
```

`npm test` runs the existing unit and integration suites, including provider failures with an injected mock or a stubbed transport. `npm run test:e2e` uses the production output from the preceding build. Rebuild after changing the source. The HTTP suite launches `next start` on loopback with an OS-assigned port and an explicit `AI_MODE=mock` and empty credential in each child process. It confirms readiness with a catalog request, uses deadlines for startup, HTTP requests and cleanup, and stops its own servers. Separate processes isolate the limit counters and duplicate fingerprints. Test failures return a nonzero process exit code.

| Layer | What it checks |
| --- | --- |
| HTTP against the production build | Both challenge GETs, four sequential questions and the scorecard. Verifies v1 requests and responses, session and challenge identity, persona order, follow-up references, exact UTF-16 evidence including emoji, rubric coverage, independent weighted total, improvement actions, limitations and mock labeling. |
| HTTP failure and concurrency scenarios | Invalid or unknown challenge IDs, blank submission or answer, malformed JSON, invalid session and transcript, persona, invented quote, invalid offsets, wrong lifecycle stage, client score and rubric, unsupported content type, oversized chunked bodies, concurrent duplicates and the shared request limit. |
| Provider stubs in `npm test` | Invalid provider JSON and structured output, out-of-range scores, fabricated evidence, timeout, upstream 429 and 503, safe errors, no automatic live-to-mock fallback or retry. The stubbed verdict with scores 4, 3 and 2 on a 0–5 scale produces 57/100 with weights 25, 35 and 40. |

## Manual smoke test in Windows PowerShell

In a dedicated PowerShell window, set mock mode for that process and start the production server after a successful build.

```powershell
$env:AI_MODE = 'mock'
npm run build
if ($LASTEXITCODE -eq 0) { npm run start -- --hostname 127.0.0.1 --port 3206 }
```

In a second PowerShell window, confirm both GET routes and then run the complete [four-turn PowerShell walkthrough](./api-contract.md#manual-final-verdict-smoke-test-in-powershell). It sends the actual questions back unchanged with each answer and checks the verdict both before and after turn four. Use a fresh `sessionId` for each session. Stop the manual server with Ctrl+C when finished.

```powershell
$base = 'http://127.0.0.1:3206'
(Invoke-RestMethod "$base/api/challenges").challenges | Select-Object id, title
(Invoke-RestMethod "$base/api/challenges/campus-room-pilot").challenge.rubric
```

### Initial question request

```json
{
  "sessionId": "verdict-api-demo",
  "challengeId": "campus-room-pilot",
  "submission": "We expect to reduce room conflicts by 50%.",
  "turns": []
}
```

### First question response in mock mode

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

See the [captured Final Verdict request and response](./verdict-http-example.json) for the complete four-turn snapshot and scorecard. The default mock scores are placeholders and sum to 0/100. Live evaluation quality requires a separate approved smoke test with synthetic inputs and a bounded provider budget.

## Expected HTTP results

| Case | HTTP | Expected body or code |
| --- | ---: | --- |
| Challenge catalog and known detail | 200 | `{challenges}` or `{challenge}` |
| Valid question or verdict | 200 | Matching `sessionId` and `challengeId`, server `mode`, `question` or `verdict` |
| Invalid JSON, ID, input, transcript or client-supplied score/rubric | 400 | `INVALID_JSON` or `VALIDATION_ERROR` |
| Well-formed unknown challenge | 404 | `CHALLENGE_NOT_FOUND` |
| Verdict before four answers or question after four answers | 409 | `INVALID_SESSION_STATE` |
| Raw body over 128 KiB | 413 | `PAYLOAD_TOO_LARGE` |
| Wrong content type | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| Duplicate, local limit or upstream rate limit | 429 | `RATE_LIMITED`. Local limits also return `Retry-After` matching `error.retryAfterSeconds`. |
| Invalid provider output | 502 | `AI_OUTPUT_INVALID` |
| Provider unavailable or network/configuration failure | 503 | `AI_UNAVAILABLE` |
| Provider deadline exceeded | 504 | `AI_TIMEOUT` |
| Unexpected internal failure | 500 | `INTERNAL_ERROR` |

Handled failures use the `{ "error": { "code": "…", "message": "…" } }` envelope with optional contract fields. Arena POST responses carry `X-Request-ID` and `Cache-Control: no-store`. The [Arena API contract v1](./api-contract.md) defines field bounds and error behavior.

## Frontend integration and acceptance

- [ ] Run the existing tests, production build and HTTP suite. Confirm both challenge GETs return the same sample and the mock flow reaches verdict after exactly four answers.
- [ ] Keep one AI action in flight at a time. Keep the returned `question` pending until an answer is provided, then append `{question, answer}` in order. Send verdict only after four answered turns.
- [ ] Preserve the exact submission and answers across failures and retries. Evidence offsets count UTF-16 code units, so trimming or normalizing text can invalidate highlights. On failure, keep the draft and transcript and advance state only after a valid success response.
- [ ] Handle `429` using the retry hint when present. Surface `502`, `503` and `504` with a recoverable error state. On `409`, check the session stage before offering another request.
- [ ] Display the `totalScore` returned by Backend and join each `criterionId` to the challenge rubric for weights and labels. Show the practice notice, limitations and **Simulated AI** when `mode` is `mock`.
- [ ] Before public use, confirm ingress controls, quotas and spending limits. Process-local controls reset on restart and each instance has its own counters. The submitted snapshot proves shape and consistency only. Authenticated provenance requires signed receipts or server-owned state. [Security limits and deployment requirements](./security.md)
