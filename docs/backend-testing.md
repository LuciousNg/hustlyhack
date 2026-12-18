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
| HTTP against the production build | Health, both challenge GETs, four sequential questions and the scorecard. The build manifest check asserts the 120-second durations. Verifies v1 requests and responses, session and challenge identity, persona order, follow-up references, exact UTF-16 evidence including emoji, rubric coverage, independent weighted total, improvement actions, limitations and mock labeling. |
| HTTP failure and concurrency scenarios | Invalid or unknown challenge IDs, blank submission or answer, malformed JSON, invalid session and transcript, persona, invented quote, invalid offsets, wrong lifecycle stage, client score and rubric, unsupported content type, oversized chunked bodies, concurrent duplicates and the shared request limit. |
| Provider stubs in `npm test` | Invalid provider JSON and structured output, out-of-range scores, fabricated evidence, timeout, upstream 429 and 503, safe errors, shared budget and retry accounting, and live-mode error handling without a mock fallback. The stubbed verdict with scores 4, 3 and 2 on a 0–5 scale produces 57/100 with weights 25, 35 and 40. |

## Manual smoke test in Windows PowerShell

In a dedicated PowerShell window, set mock mode for that process and start the production server after a successful build.

```powershell
$env:AI_MODE = 'mock'
npm run build
if ($LASTEXITCODE -eq 0) { npm run start -- --hostname 127.0.0.1 --port 3206 }
```

In a second PowerShell window, check health and both catalog GETs and then run the complete [four-turn PowerShell walkthrough](./api-contract.md#manual-final-verdict-smoke-test-in-powershell). It sends the actual questions back unchanged with each answer and checks the verdict both before and after turn four. Use a fresh `sessionId` for each session. Stop the manual server with Ctrl+C when finished.

```powershell
$base = 'http://127.0.0.1:3206'
Invoke-RestMethod "$base/api/health"
(Invoke-RestMethod "$base/api/challenges").challenges | Select-Object id, title
(Invoke-RestMethod "$base/api/challenges/campus-room-pilot").challenge.rubric
```

The [Frontend API reference](backend-handoff.md#3-api-reference) supplies the initial question JSON. The [captured HTTP fixture](verdict-http-example.json) contains the complete four-answer verdict snapshot and response.

## Expected HTTP results

Use the [Frontend error and recovery table](backend-handoff.md#8-xử-lý-lỗi) and the [API contract](api-contract.md#errors) as the reference for HTTP status and error codes. Both Arena POST routes include a correlation header on handled responses. Redirects, platform errors and network failures can have other shapes.

## Frontend integration and acceptance

Use the [Frontend handoff](backend-handoff.md) for the complete session flow, fixture references and UI checklist. The production HTTP suite checks Backend behavior. Browser integration still needs a separate end-to-end walkthrough.
