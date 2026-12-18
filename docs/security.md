# Arena API security and reliability

## Audit findings and protections

Before BE-07, repeat or parallel POSTs could start independent provider calls against a single session snapshot. The two Arena POST routes now share a process-local request window, hourly AI generation allowance and concurrency cap. Admission runs before body parsing. A generation reservation is acquired only after media type, size, JSON, catalog ID, transcript, evidence and completion checks pass. Challenge GETs use the validated local catalog and carry no AI cost.

The parser checks a declared `Content-Length` and counts the raw UTF-8 bytes it actually reads. It rejects bodies above 128 KiB and cancels an unfinished body after 10 seconds. An unfinished body uses the existing `400 INVALID_JSON` envelope. The app relies on the hosting ingress to enforce connection and body limits before a request reaches Next.js.

The server controls the rubric, persona policy, model, provider endpoint and system message. Submission and transcript strings go inside JSON in the user message. The system message instructs the model to ignore embedded directives. Schema and context checks enforce evidence offsets, known criteria, valid scores and the expected output fields. The evaluation engine computes the total from the canonical rubric. A valid output can still contain poor reasoning or be influenced by embedded text, so these checks reduce risk while model behavior remains a live evaluation concern.

The bounded provider deadline covers headers and response streaming. Network failures, auth failures, upstream quota, timeouts, malformed or truncated responses and invalid structured output use sanitized errors. Each admitted generation uses one local allowance unit, and an optional direct Google Gemini Native retry consumes another unit before dispatch. The generation slot and duplicate reservation remain active through retry backoff and are released on failure. A failed attempt still consumes its allowance. [AI retry policy](./ai-provider.md#retry-policy)

## Shared protection for hosted live

On Vercel Preview and Production, live Arena POSTs require shared protection. On other hosts, set `AI_RESOURCE_PROTECTION=shared` for the public live profile. The Vercel check uses exposed system environment variables. A setting of `local` cannot disable it on detected hosted Vercel invocations. Local live can keep process-local limits. Mock skips the shared store, including in Preview.

After process-local rate admission and before reading the body, each live Arena POST reserves one shared admission. After request validation and local reservation, the provider adapter reserves one shared attempt immediately before **each** upstream dispatch, including a retry. Both routes and all instances with the same store and namespace use the same two counters. A single Redis `EVAL` checks the limit, increments on admission and attaches expiry to a new counter. The admission window is 60 seconds and the provider window is 3,600 seconds, each starting with its first debit. Node restarts have no effect on these windows. The store receives commands, limit values and counter keys without session identifiers or practice data. [Upstash REST](https://upstash.com/docs/redis/features/restapi) · [Redis atomic scripts](https://redis.io/docs/latest/interact/programmability/eval-intro/)

| Server variable | Hosted live value |
| --- | --- |
| `AI_RESOURCE_PROTECTION` | Set to `shared` explicitly for deployed live profiles. Vercel-hosted live also requires shared protection by detection. |
| `UPSTASH_REDIS_REST_URL` | Write-capable Upstash regional database REST origin over HTTPS. |
| `UPSTASH_REDIS_REST_TOKEN` | Server-side write credential for that database. |
| `AI_SHARED_BUDGET_NAMESPACE` | Stable shared name, 1–64 lowercase letters, digits or hyphens, starting with a letter or digit. |
| `AI_SHARED_REQUESTS_PER_MINUTE` | Required whole number from 1 to 10,000. Counts both Arena POSTs across instances. |
| `AI_SHARED_PROVIDER_CALLS_PER_HOUR` | Required whole number from 1 to 10,000. Counts first attempts and retries across both routes and instances. |

Set both limits deliberately and use the same values, namespace and database across deployments that share a credential and budget. Keep keys through redeploys and rollbacks. Provision a durable regional store with eviction disabled for these counters. Deleting keys, switching namespaces or losing store state invalidates the budget. Fixed windows can allow adjacent bursts across a boundary. Provider-side quotas remain necessary.

Exhaustion returns `429 RATE_LIMITED`. Shared admission supplies `Retry-After` from the counter TTL. Missing or invalid configuration, store failure or an invalid reply fails with a sanitized `503 AI_UNAVAILABLE`; an elapsed provider deadline still applies. Each Redis operation is bounded to 1.5 seconds. Dispatch requires an acknowledged debit. A lost Redis reply or a failed provider attempt never triggers a refund. A rejected retry cannot dispatch, and live cannot fall back to mock or process-only protection.

Concurrency and duplicate reservations remain process-local. Changing a session ID can change its duplicate fingerprint, and a separate instance can have a separate local reservation. Both still use the same shared counters. WAF is still required for caller traffic and early admission protection. Add shared in-flight leases if the deployment needs a hard cross-instance concurrency ceiling. BE-09F verified real Redis with two local Node.js processes, a private test namespace and a provider stub. Concurrent admission, budget exhaustion, restart persistence, TTL and retry accounting passed. Hosted Redis configuration, eviction and failover still need verification. [Verification evidence](product-strengths.md) · [Public deployment gate](vercel-deployment.md#public-live-release-gate)

## Server settings

Set the following in the server environment or use the defaults in `.env.example`. Changes take effect when the Node.js process restarts. Values must be integers within the listed ranges. Invalid settings fail closed on the two POST routes with a generic `500`.

| Setting | Default | Allowed | Scope |
| --- | ---: | ---: | --- |
| `AI_RATE_MAX_REQUESTS` | 60 | 1–10,000 | POST attempts from all callers per request window, including failed validation and duplicates |
| `AI_RATE_WINDOW_SECONDS` | 60 | 1–3,600 | Length of the fixed request window |
| `AI_MAX_CONCURRENT_REQUESTS` | 2 | 1–32 | Active generation operations across both routes |
| `AI_MAX_GENERATIONS_PER_HOUR` | 120 | 1–10,000 | Generation attempts across both routes per fixed hour, including failures |
| `AI_DUPLICATE_TTL_SECONDS` | 30 | 1–300 | Duplicate cooldown starting at successful completion |

The request and hourly counters each start their first window at the first relevant event. Bursts can straddle a window boundary. The limits apply in both AI modes. All callers share the same counters, so untrusted identity and forwarding headers have no effect. The defaults allow a full practice flow of four questions and one verdict while leaving room for a small demo. The hourly allowance counts attempts and is independent of billed tokens and provider spend.

Local rejections use `429 RATE_LIMITED`, `retryAfterSeconds` and a matching `Retry-After` header. In-flight, concurrency and capacity rejections give a short advisory delay. Fixed-window and completed-duplicate rejections report time remaining. Callers can preserve the draft and present the delay. A provider can return a separate `429` using the same error code.

## Duplicate requests and session integrity

The guard computes a keyed SHA-256 fingerprint from the validated snapshot, endpoint and server mode. Object key order and JSON formatting are normalized while exact submission text, transcript content and session ID remain part of the fingerprint. Identical requests are rejected while the first is running and for the configured period after success. Every response is produced for its own admitted request. Failures remove the reservation immediately and remain subject to the shared rate and quota limits.

The process stores at most 512 digests and deadlines, with lazy TTL cleanup on the next generation attempt. Payloads and AI responses are outside this state. Reservations remain active until the bounded provider work completes. Restarts and separate processes have independent state and counters. A changed snapshot or session ID is a new fingerprint, so suppression handles accidental duplicates and relies on quotas and ingress controls for broader abuse.

The transcript validator checks the ID, canonical challenge and rubric, order, persona, answered-turn count and evidence against the supplied snapshot. `sessionId` correlates a response to a client session. Proof of authorship or ordering across requests would require server-owned session state or signed, expiring turn receipts. Either approach would affect the Frontend session lifecycle and require a coordinated contract change. Distributed replay protection additionally requires shared enforcement across instances.

## Secrets and diagnostics

The provider key is read on the server from `AI_API_KEY`. `.env.example` carries an empty key and `.env.local` remains Git-ignored. For hosting, set credentials with the platform's server-side secret mechanism. The adapter sends credentials only to the configured HTTPS endpoint and rejects redirects. AI responses use `Cache-Control: no-store`.

Each handled Arena POST has a server-generated `X-Request-ID` shared by route, handler and provider events. The route records endpoint, status, public error code, local limit reason, total processing time and generation time when applicable. Provider events record attempts and retry count. War Room timing also records its provider stage separately. These events omit keys, headers, fingerprints, prompts, submissions, transcripts and raw provider responses.

## Before public deployment

1. Put the origin behind a trusted ingress with request and body limits, slow-connection deadlines and distributed rate enforcement when running multiple instances. Restrict direct access to the origin. When using client identifiers at ingress, derive them from a trusted proxy boundary and apply limits before traffic reaches the app. A shared process-wide bucket alone allows one caller to use another caller's budget. [Next.js self-hosting guidance](https://nextjs.org/docs/app/guides/self-hosting)
2. Set provider-side token or request quotas and a hard spend cap where supported. Use alerts and an operational shutoff for any uncapped spend. Use a dedicated demo key and verify quota across all instances, accounting for output and reasoning tokens. [OWASP API4 resource consumption guidance](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/)
3. Review production logs and browser assets for secret exposure and validate the selected ingress, model and quota with a controlled synthetic smoke test. BE-07 verification uses simulated AI and stubbed upstream failures. Live behavior, distributed enforcement and deployment settings require separate verification.
