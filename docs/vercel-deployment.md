# Vercel deployment and operations

## Import and build

The hackathon prototype is deployed at [hustlyhack.vercel.app](https://hustlyhack.vercel.app/) and has completed a manual Live AI flow. Use these settings when setting up a new project or reviewing an existing environment. Git integration can build and deploy on branch pushes, and the initial deployment can become Production. Confirm the intended production branch, access settings and **mock** environment before authorizing the first deployment. Keep hosted access closed until its release checks pass. [GitHub integration](https://vercel.com/docs/git/vercel-for-github) · [Domain assignment](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting)

| Setting | Value |
| --- | --- |
| Git import | Select the approved GitHub repository and use its repository root |
| Framework preset | Next.js |
| Node.js | 24.x for the build and Functions, matching `package.json`. Confirm npm 11.x in the build environment |
| Install command | `npm ci` with the committed `package-lock.json` |
| Build command | `npm run build` |
| Output and serving | Keep the Next.js preset's output and routing. Vercel serves the routes as Functions. Use `npm run start -- --hostname 127.0.0.1` only for local production smoke tests |
| Compute | Enable Fluid Compute and verify the effective duration on both Arena Functions |

[Node.js 24 and npm 11 support](https://vercel.com/changelog/node-js-24-lts-is-now-generally-available-for-builds-and-functions) · [Build settings](https://vercel.com/docs/builds/configure-a-build)

## Function compatibility and time budget

Both Arena POST routes declare `runtime = "nodejs"` and `maxDuration = 120` in their route modules. There is no competing `vercel.json` or Next.js duration override in the repository. Confirm the deployed route settings in Vercel. [Function duration configuration](https://vercel.com/docs/functions/configuring-functions/duration)

| Stage | Budget |
| --- | ---: |
| Arena request body read | 10,000 ms |
| FAST provider deadline | 60,000 ms |
| REASONING provider deadline | 90,000 ms |
| Remaining nominal function headroom | 50,000 ms FAST / 20,000 ms REASONING |
| Direct Frontend request timeout | 130,000 ms recommended |

Provider attempts, including backoff and upstream body reading, share the provider deadline. The remaining function time covers runtime startup where applicable, request validation, prompt construction, synchronous parsing and validation, response handling and logging. A host or gateway timeout can end the request earlier and produce a platform error outside the app's v1 envelope.

Expose Vercel system variables in the project. When `VERCEL=1` and `VERCEL_ENV` is outside Development, either live provider deadline above 90,000 ms fails before an outbound provider request with the existing sanitized `503 AI_UNAVAILABLE` response. Local development keeps the existing range up to 120,000 ms. The code never lengthens the configured deadlines. Check the effective system variables and test the deployed error path before opening hosted live traffic. [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables)

- Fluid Compute can reuse a warm function instance and share it across concurrent invocations. Separate instances, functions or regions can have independent state. The repository uses bundled challenge fixtures and process memory for local limits, with no runtime dependency on persistent filesystem writes. Vercel's writable scratch space is temporary. [Fluid Compute](https://vercel.com/docs/fluid-compute) · [Runtime filesystem](https://vercel.com/docs/functions/runtimes#file-system-support)
- Vercel's Function payload limit is 4.5 MB per request or response. The application applies its stricter 128 KiB inbound and outbound provider request limits and 256 KiB provider response cap. Keep request-size and deadline enforcement in any host gateway too. [Function limits](https://vercel.com/docs/functions/limitations#request-body-size)

## Environment profiles

| Scope | Initial profile |
| --- | --- |
| Development | `AI_MODE=mock` for routine work. Keep any approved local live settings in ignored local environment files |
| Preview | `AI_MODE=mock`, no provider key. Enable and verify deployment access protection before sharing the URL |
| Production | Keep `AI_MODE=mock` and leave the provider key unset until the public live release gate passes. Public mock also requires its own hosted smoke and resource checks |

Apply environment variables separately per scope and redeploy after changes. Label mock output as simulated. For a later approved live deployment, enter the following on the server. Store `AI_API_KEY` as a Vercel **Secret** scoped to the intended environment. [Environment variables](https://vercel.com/docs/environment-variables) · [Config and Secret types](https://vercel.com/changelog/environment-variables-now-use-config-and-secret-types)

```dotenv
AI_MODE=live
AI_PROVIDER=gemini-native
AI_GEMINI_AUTH_MODE=google-api-key
AI_BASE_URL=https://generativelanguage.googleapis.com
AI_API_KEY=<server-side-secret>
AI_MODEL_FAST=gemini-3.5-flash-lite
AI_MODEL_REASONING=gemini-3.5-flash-lite
AI_REASONING_EFFORT_FAST=minimal
AI_REASONING_EFFORT_REASONING=low
AI_TIMEOUT_FAST_MS=60000
AI_TIMEOUT_REASONING_MS=90000
AI_MAX_RETRIES=1
AI_RESOURCE_PROTECTION=shared
AI_SHARED_BUDGET_NAMESPACE=shadow-arena-production
AI_SHARED_REQUESTS_PER_MINUTE=60
AI_SHARED_PROVIDER_CALLS_PER_HOUR=120
UPSTASH_REDIS_REST_URL=<regional-upstash-rest-origin>
UPSTASH_REDIS_REST_TOKEN=<server-side-secret>
```

## Anonymous use and host website integration

The app keeps the existing anonymous lifecycle and relative API paths. A `sessionId` correlates requests and provides no proof of identity or ownership. The UI is optional for an API caller, so enforce policy on direct POSTs to both Arena paths and cover every reachable deployment URL. Keep provider credentials server-side.

Prefer same-origin routing on the host website. Before choosing direct origin, proxy or iframe integration, confirm the host origin, route prefix and rewrite rules, reachable backend origins, request and idle deadlines at each proxy hop, and any iframe origin, sandbox, cookie and CSP `frame-ancestors` requirements. The 130-second client recommendation assumes a direct request. Verify the real gateway behavior if the host proxies requests. Any cross-origin or iframe policy needs an explicit decision for the confirmed origins.

## Public live release gate

**Scaled public live operations require independent verification.** The hosted prototype smoke test verifies the main user flow. BE-09F verified shared admission and provider call budgets with real Redis, two local Node.js processes and a provider stub. For scaled operation, verify the effective regional database configuration in Vercel, WAF enforcement and provider quotas. Local concurrency and duplicate reservations remain per process. [Shared protection settings](./security.md#shared-protection-for-hosted-live) · [Local verification](product-strengths.md)

- **Ingress:** configure Vercel WAF rate limiting for POSTs to both Arena routes, including traffic that reaches a deployment URL directly. Use Vercel's trusted counting key, choose limits for the intended demo, and verify enforcement on the deployed paths. The WAF counts incoming requests. Provider retries occur inside functions. [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
- **Shared enforcement:** set the example limits deliberately for the intended demo. Scope `UPSTASH_REDIS_REST_TOKEN` as a server-only Secret and use one regional database with eviction disabled and a stable namespace across all instances sharing the provider allowance. Keep Vercel system variables exposed. Check hosted admission, concurrent debits, retry, restart and outages. If the deployment requires a hard global in-flight limit, add and verify shared leases before opening traffic. The implemented hourly call limit alone does not impose that concurrency ceiling.
- **Provider and operations:** verify request or token quotas and a spending cap where available for the dedicated credential. Set alerts and an emergency shutoff. Test WAF, global attempt budget and provider quotas separately. A complete live practice takes five initial generations and can use up to ten calls when retries are eligible and admitted. [Provider budget and deployment checks](./deployment.md#environment-and-provider-budget)

## Hobby constraints

With Fluid Compute, Hobby supports up to 300 seconds per Node.js Function. Without Fluid Compute its ceiling is 60 seconds, so the configured 120 seconds requires Fluid on Hobby. Hobby has one WAF rate-limit rule per project. Standard Deployment Protection can protect Preview and deployment URLs, while production domains remain public under that scope. Check the project's plan, protection scope, usage allowance and whether Hobby's personal, non-commercial terms fit the intended website integration. [Duration limits](https://vercel.com/docs/functions/limitations#max-duration) · [WAF limits](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Deployment Protection](https://vercel.com/docs/deployment-protection) · [Hobby terms](https://vercel.com/docs/plans/hobby)

## Deployment and smoke checklists

- [ ] Confirm repository, plan, Node/npm, build options, Fluid Compute, route durations, system variables and Preview protection.
- [ ] In an owner-approved protected Preview, verify the built revision and access denied from an unauthorized browser or API client. After authorized access, verify `GET /api/health` returns HTTP 200 with `{"status":"ok"}` and `Cache-Control: no-store`. Health reports app liveness and makes no provider call.
- [ ] Verify challenge list and detail, four mock questions and Final Verdict, v1 validation, correct mode, evidence spans and deterministic total. Check errors, request correlation, response latency and absence of secrets in browser assets and logs.
- [ ] Before any public deployment, verify the actual host integration, access policy, rate enforcement and proxy deadlines. Before enabling live, additionally validate shared admission and attempt budgets under concurrent traffic, upstream quotas and a single owner-approved hosted live smoke with synthetic inputs.

## Rollback

Keep a known-good deployment and record its mode, quota and access settings. On a production regression, first disable live exposure at the active protection boundary if needed. Use **Instant Rollback** to an eligible known-good Production deployment, or redeploy the known-good revision with approved runtime settings. Hobby Instant Rollback is limited to the previous Production deployment. A restored deployment may use its previous environment values, so recheck mode, access, duration and credential scope before serving traffic. Repeat health and mock smoke checks after rollback. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
