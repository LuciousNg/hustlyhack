# Backend deployment readiness

| Readiness gate | Status | Evidence and remaining work |
| --- | --- | --- |
| **MOCK INTEGRATION READY** | **YES** | All four v1 routes pass the production-build HTTP suite on loopback in mock mode, including four War Room answers, Final Verdict and independent weighted-score verification. |
| **LIVE AI READY** | **NO** | Live tests reached the provider, but no complete four-turn live session and live verdict have passed. The most recent War Room retest through XAH stopped on upstream `502` after roughly 53 seconds with a 60-second FAST deadline. The public response was `503 AI_UNAVAILABLE`. |
| **PUBLIC DEPLOYMENT READY** | **NO** | Hosting, real timeout budgets, ingress controls, shared quotas and provider spending limits remain to be selected and verified. Live acceptance is still open. |

## Runtime and verification

The service uses the Next.js App Router with a Node.js runtime. Use Node.js 24.x and npm 11.x as declared in `package.json`. The locked stack includes Next.js 16.5.2, React 19.3.1 and TypeScript 5.9.3. Build from the committed `package-lock.json` with `npm ci` on a clean host, then run `npm run build` and `npm run start` or the host's equivalent Node server command. Static export cannot serve the AI routes. The provider entry point uses `server-only` and provider requests originate in the server process. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

For local verification, run the commands below in a dedicated PowerShell window. These process overrides leave `.env.local` in place. Run type generation before the production build and build before the HTTP suite.

```powershell
$env:AI_MODE = 'mock'
$env:AI_API_KEY = ''
npm test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
git diff --check
git status --short
```

## Environment profiles

### A. Local development for Frontend integration

Set `AI_MODE=mock`. `.env.example` starts with this mode. The local catalog and scripted mock outputs need no credential. Start with `npm run dev`. For production-mode integration, use the build and start commands above. Display **Simulated AI** from the response `mode`. [Frontend handoff](./backend-handoff.md)

### B. Local live testing with approval

Use the selected provider's explicit profile and a scoped server credential. The following example records the local XAH test configuration. Change options only through an approved test plan. Timeout values are optional integers from 1,000 to 120,000 ms with a 30,000 ms default for each purpose.

```dotenv
AI_MODE=live
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.xah.io/v1
AI_API_KEY=
AI_MODEL_FAST=claude-haiku-5-5
AI_MODEL_REASONING=claude-haiku-5-5
AI_REASONING_EFFORT_FAST=low
AI_REASONING_EFFORT_REASONING=medium
AI_TIMEOUT_FAST_MS=60000
AI_TIMEOUT_REASONING_MS=90000
```

Keep the actual key in the local server environment and restart after a configuration change. Use synthetic data and an approved call budget. A complete session needs four question generations and one verdict generation, each with one provider attempt. Stop on failure within the approved test plan. The 60/90-second profile is experimental. It increases allowed wait time while inference speed stays the same. XAH acceptance of and behavior for individual inference parameters remain separate validation questions. [Provider profiles and timeout policy](./ai-provider.md)

### C. Production

Use the host's server-only secret injection for `AI_API_KEY` and provide `AI_MODE`, `AI_PROVIDER`, `AI_BASE_URL`, both model IDs, any approved effort settings and the purpose-specific deadlines as runtime settings. Credentials belong outside `NEXT_PUBLIC_*`, build artifacts, source control and browser bundles. A mock deployment uses server `AI_MODE=mock` and requires visible simulation labeling. Enable live for public use only after live and public gates are satisfied. Keep `.env.local` Git-ignored and use placeholders in shared examples.

## Deployment audit and public checklist

| Surface | Current behavior | Required verification or control before public use |
| --- | --- | --- |
| Host, proxy and client deadlines | POST body read deadline is 10 seconds. The provider deadline covers response headers and body. There is no separate application-wide route deadline | Check the host and proxy for execution, connection and idle limits against the chosen provider deadline plus ingress, body reading and application time. Verify the actual browser/client deadline and recovery UX. Neither hosting limits nor 60/90-second compatibility have been measured |
| Payload limits | Arena POSTs accept JSON up to 128 KiB. The adapter caps the serialized outbound request at 128 KiB and upstream response at 256 KiB | Bound request sizes and slow connections at the trusted ingress. Verify a representative valid request and oversize rejection on the target host. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting#reverse-proxy) |
| Rate limiting and concurrency | Both AI routes share in-memory defaults of 60 POST attempts per 60 seconds, 2 concurrent generations and 120 generation attempts per hour. The state is per process and resets on restart. Duplicate snapshots are rejected in flight and cool down for 30 seconds after a success by default | Enforce public abuse controls at the ingress, using trusted client identity where applicable. Prevent direct origin bypass. Apply shared limits across instances and verify behavior under parallel traffic and restarts. Longer deadlines can occupy generation slots longer. [Security settings](./security.md#server-settings) |
| Session and evidence integrity | v1 validates the supplied transcript against canonical challenge, persona order, exact quote and turn requirements. A `sessionId` correlates a snapshot | The server cannot authenticate who authored prior turns or prove they were generated in order across requests. Treat feedback as practice. Any requirement for verified provenance needs a separate design and validation step |
| Prompt injection | The adapter separates server instructions from untrusted JSON input. Domain validators check schema, rubric, scores and exact evidence | Treat model feedback as untrusted and validate behavioral quality with synthetic data before release. Schema and evidence validation cannot guarantee that the model follows every behavioral instruction |
| Quota and cost | Local generation limits count attempts and operate independently per process | Configure provider-side quotas, a spending cap where supported, alerts and an operational shutoff. Verify those limits across all replicas with a dedicated demo credential. [OWASP API resource consumption guidance](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/) |
| Secret protection and observability | Server-only adapter, HTTPS transport with redirects rejected, sanitized v1 errors and `Cache-Control: no-store` for Arena POSTs. Logs contain route request ID, status, generation stage timing, provider error category, model purpose and effective deadline | Verify secrets remain absent from browser assets, runtime logs and error responses. Use `X-Request-ID` to find the route event. Keep logs free of full prompts, submissions, answers and provider bodies. [Logging and security limits](./security.md#secrets-and-diagnostics) |
| Live reliability | No automatic retry or provider fallback. Mock flow has local HTTP coverage. XAH timeout and upstream failure have blocked the live flow | Run an approved, budgeted session with four live questions and a grounded, valid verdict. Exercise the actual client on the intended host, verify errors and recovery, record end-to-end latency and confirm the product owner's acceptance |

Keep public access closed until the live flow, deployment controls and a fresh-browser walkthrough on the intended host are verified. Record the host limits, ingress setup, provider budget and smoke results with the human review. [Repository workflow](../WORKFLOW.md)
