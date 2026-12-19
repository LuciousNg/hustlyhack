# Backend deployment readiness

The prototype runs on Vercel and has completed a manual Live AI flow. The platform guide covers Git import, Fluid Compute, the 120-second Node.js Function durations for both Arena POSTs, Preview protection, environment settings and the anonymous public live release gate. Hosted WAF, quota and load verification remain operational release checks. [Vercel deployment guide](./vercel-deployment.md)

| Gate | State |
| --- | --- |
| Local production | Verify the production build and loopback HTTP suite below. The suite covers health and the complete mock Backend flow. |
| Private hosted demo | Requires a verified access gate, origin restrictions, provider budget and a smoke test on the intended host. |
| Public deployment | **BLOCKED.** Hosting, ingress access and abuse controls, shared quotas, provider spend limits and the public flow have yet to be verified. |

BE-09C completed the local production live flow through four War Room questions and a valid Final Verdict. BE-09F verified the shared guard with real Redis from two local processes and a provider stub. Hosted smoke tests are still pending. Final Verdict may omit relevant transcript evidence. Its score is AI-assisted practice feedback. Official contest results come from the organizers. [Verified evidence](product-strengths.md)

## Build and run locally

Use a Node.js 24.x runtime and npm 11.x. Install from the committed lockfile with `npm ci` on a fresh host. Build and run the Next.js Node server. Static export is incompatible with the Arena API routes.

```powershell
$env:AI_MODE = 'mock'
$env:NEXT_TELEMETRY_DISABLED = '1'
npm test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
git diff --check
git status --short
npm run start -- --hostname 127.0.0.1
```

Open a second terminal and run `Invoke-RestMethod http://127.0.0.1:3000/api/health`. A running app returns HTTP 200 with `{"status":"ok"}` and `Cache-Control: no-store`. This is an app liveness check independent of the challenge catalog, provider, credentials and quotas. Use the loopback production HTTP test suite for Backend flow verification.

## Environment and provider budget

- **Mock mode.** Set `AI_MODE=mock` for integration or an explicitly labeled **Simulated AI** demo. Mock mode requires no provider credential and makes no provider requests.
- **Live mode.** Use the approved provider profile and inject `AI_API_KEY` as a server-only runtime secret. Supply `AI_MODE`, `AI_PROVIDER`, `AI_BASE_URL`, both model IDs, any required auth mode, and the approved effort, timeout and retry settings. Keep keys out of `NEXT_PUBLIC_*`, build inputs used for browser assets, Git and logs. Use the placeholders in `.env.example`. The local live baseline used native Gemini through Google API-key authentication, the same Flash-Lite model for both purposes, FAST MINIMAL, REASONING LOW, 60/90-second deadlines and one eligible retry. [Provider profiles](./ai-provider.md) · [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)
- **Process-local limits.** Both Arena POSTs share a default 60 requests per 60 seconds, 2 concurrent generations and 120 generation attempts per hour. `AI_MAX_GENERATIONS_PER_HOUR` bounds admission plus actual retry dispatch. Failed attempts consume allowance. A four-question session plus verdict takes five provider calls without retries, or up to ten with one eligible retry per generation and available budget. Duplicate reservations hold through retry and are released on failure. Successful duplicates are suppressed for 30 seconds by default. [Protection settings](./security.md#server-settings)
- **Budget across restarts and replicas.** Local counters reset on restart. Hosted live requires the shared Upstash REST admission and provider counters, which persist across Node restarts and debit each attempt, including retries. Shared store configuration and availability are required for live dispatch. Use a separate provider-side quota, spending cap where supported, alerts, and an operational shutoff. Attempt counts do not measure spend or tokens. [Shared protection settings](./security.md#shared-protection-for-hosted-live) · [OWASP API resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/)

## Hosting and access checklist

- [ ] Put the entire private demo behind the host's access gate or trusted ingress. Serve the UI and API on the same origin through the gate, including direct requests to Arena POSTs. Close direct access to the origin. If the gate uses cookies, verify the browser receives them and can call the API without putting credentials in Frontend code. Verify access is denied to an unauthenticated browser and direct API clients. Place health probes on a private path through the same infrastructure or give the probe authorized access.
- [ ] Enforce ingress body-size, connection, slow-body and per-caller request limits before requests reach the app. Arena POSTs bound JSON bodies to 128 KiB and use a 10-second application body-read deadline. A request may occupy resources before generation admission. Apply any caller-based limits at a trusted boundary using identity supplied by that boundary. The app's shared limiter does not use client-provided IP headers. [Next.js reverse proxy guidance](https://nextjs.org/docs/app/guides/self-hosting#reverse-proxy)
- [ ] Verify execution deadlines, proxy and client timeouts, and cancellation on Vercel and any host website gateway. Allow for ingress and body reading, application overhead and the full configured provider deadline. Any upstream retry and backoff share that provider deadline. For direct requests, use a 130-second client timeout. Test memory and request capacity with the intended instance size and concurrency.
- [ ] Verify server-only Gemini and Redis secret injection and inspect browser bundles and logs. Use a dedicated demo key. Test shared admission, concurrent attempts, exhaustion and store outages across instances before enabling live. Verify the provider's quota and spending controls independently.
- [ ] Run health, a fresh-browser mock flow, error-recovery checks and a separate approved live smoke on the target host. For public access, also verify cross-instance rate and generation enforcement, restart behavior, and any public-use controls agreed by the owner. Record these results before opening access.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Health returns 200 but the AI route fails | Health measures app liveness. Check provider settings and quota using the correlated Arena logs. |
| `429 RATE_LIMITED` | Check `Retry-After` and the `arena_request` limit reason. Distinguish duplicate, concurrency and process quota from upstream rate limiting. |
| `503 AI_UNAVAILABLE` or `504 AI_TIMEOUT` | Check provider status, runtime configuration, effective deadline and retry metrics. Check ingress and host timeout logs for requests that never reached the route. |
| `502 AI_OUTPUT_INVALID` | Consult sanitized output diagnostics for JSON or evidence failures. Preserve the user's draft so they can choose when to retry. |

Look up the response's `X-Request-ID` in `arena_request` for endpoint, status, error code and total latency. The same ID joins handler timing and `ai_provider_request` attempt and retry metrics. Logs omit secrets and raw submissions, prompts, transcripts and provider responses.
