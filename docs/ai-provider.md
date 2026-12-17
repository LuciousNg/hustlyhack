# Server-side AI provider

BE-03 supplies the Node.js adapter used by the War Room question endpoint. Server callers import `createAiProvider`, `AiProviderError` and interface types from `@/lib/ai`. The entry point uses Next.js's `server-only` guard. The implementation also depends on Node.js built-ins. [Next.js server and client module boundaries](https://nextjs.org/docs/app/getting-started/server-and-client-components#preventing-environment-poisoning)

`AiProvider.generate<T>` takes server-authored `systemInstructions`, user `input`, optional `context`, model `purpose`, `maxOutputTokens`, optional `timeoutMs` and a required `validate` callback. It returns `{ mode, value }` after validation. The caller includes the expected output shape in its instructions and can use a BE-01 validator through a closure with the canonical challenge and request. For example, wrap the proposed question in server-owned response fields, call `validateQuestionResponse`, and extract the validated question. The adapter has no knowledge of judge roles, scoring rules or session progression.

The assistant receives the input and context together as JSON data in a single `user` message. Only the server supplies the separate `system` message. Future handlers should validate their public request and construct the generation request explicitly. Provider settings, model identifiers and system instructions belong to server code and configuration.

## Configuration

Copy `.env.example` to `.env.local` if no local file exists, then use the following server environment settings.

| Variable | Value |
| --- | --- |
| `AI_MODE` | Explicit `mock` or `live`. A missing or unknown mode is a configuration error |
| `AI_API_KEY` | Required for live. Bearer credential supplied by the chosen provider |
| `AI_BASE_URL` | Required for live. Trusted HTTPS API base such as `https://provider.example/v1`. Include any provider prefix or version. The adapter appends `/chat/completions` and rejects URL credentials, query parameters, fragments and full completion URLs |
| `AI_MODEL_FAST` | Required for live. Provider model ID for routine questions and simpler work |
| `AI_MODEL_REASONING` | Required for live. Provider model ID for deeper follow-ups and evaluation. May equal `AI_MODEL_FAST` |
| `AI_REASONING_EFFORT_FAST` | Optional `low`, `medium`, or `high`. Use `low` as the initial setting for `gemini-3.8-flash` |
| `AI_REASONING_EFFORT_REASONING` | Optional `low`, `medium`, or `high`. Use `medium` as the initial setting for `gemini-3.8-flash` |

Keep `.env.local` out of Git and secrets out of `NEXT_PUBLIC_*` variables. Set the URL to an operator-approved provider. Redirects are rejected so the adapter sends credentials only to the configured endpoint.

**Live** sends one non-streaming Chat Completions request through native `fetch` with Bearer auth, `system` and `user` roles, `max_completion_tokens`, `stream: false` and `n: 1`. The provider must support this subset, including the system role and completion token field. Some compatible services or models use other token-limit fields, roles or output envelopes and will need a verified adapter change. No provider or model is selected by BE-03. [Chat Completions request and response format](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

Set the two effort variables in `.env.local` to opt in. Missing or blank values omit `reasoning_effort` for that purpose, so a provider without this capability can continue to use its default. Other values result in `AI_UNAVAILABLE` before any call. Mock mode ignores these variables. The adapter sends only `reasoning_effort` for this option. Google maps it to Gemini's thinking level and documents `low`, `medium`, and `high` for `gemini-3.8-flash`, whose default is `medium`. Live acceptance with the new settings is pending. [Gemini OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai#thinking), [Gemini thinking levels](https://ai.google.dev/gemini-api/docs/thinking#thinking-levels)

```dotenv
AI_REASONING_EFFORT_FAST=low
AI_REASONING_EFFORT_REASONING=medium
```

**Mock** runs locally and returns `mode: "mock"`. Its default fixture is `{ "message": "Simulated AI response." }`. Server tests can inject a domain fixture or a named failure when creating the provider. Mock runs use the same validator as live runs. Display mock results as **Simulated AI** when wiring a UI.

## Validation and failure handling

Live results must contain exactly one completed assistant choice with `finish_reason: "stop"`, no refusal and JSON text in `message.content`. The adapter parses the HTTP envelope and then parses the model text. The caller's validator checks the parsed value before use. Blank content, truncation, malformed JSON, invalid shape and validator failures map to `AI_OUTPUT_INVALID`. This path uses instructions and local validation, so API-level JSON Schema support is optional. Both HTTP routes apply the [Arena protections](./security.md) before starting provider work.

The adapter bounds generation to 1–8,192 completion tokens, 16 history entries, a 128 KiB serialized request and a 256 KiB provider response. The deadline defaults to 30 seconds, can be set from 1 to 60,000 ms, and covers receipt of headers and reading the response body. An abort ends the request when possible. A remote provider may still finish an already received request, so there is no automatic retry or live-to-mock fallback.

| Event | Public code | Status for future handlers |
| --- | --- | --- |
| Missing or invalid configuration, upstream 401/403, network or upstream 5xx | `AI_UNAVAILABLE` | 503 |
| Upstream 429 | `RATE_LIMITED` | 429 |
| Local deadline exceeded | `AI_TIMEOUT` | 504 |
| Malformed, incomplete or invalid structured output | `AI_OUTPUT_INVALID` | 502 |
| Server request options outside adapter limits | `INTERNAL_ERROR` | 500 |

Future handlers can map `AiProviderError.status` and `toResponseBody()` to the BE-01 envelope. Messages are fixed and provider bodies, credentials, request text and validator details are omitted from them.

## Verification and live smoke prerequisites

Run `npm test` for the mock provider, injected HTTP responses, BE-01 validator integration and challenge regression coverage. Run `npm run lint`, `npm run typecheck` and `npm run build` for the project checks. The automated tests require no provider connection.

A controlled live smoke test requires an approved provider endpoint, a scoped credential, supported FAST and REASONING model IDs, outbound HTTPS access and an agreed spend limit. BE-03.1 verified one successful FAST call in about 28 seconds. BE-04 verified War Room via mock HTTP and stubbed provider HTTP only. A live War Room smoke test should compare follow-ups for contrasting synthetic answers and record latency for both model purposes.

## War Room latency and live comparison

Before BE-04.1, a valid live turn already sent one request and let the provider select its default reasoning effort. The caps were 768 FAST and 1,024 REASONING completion tokens with a 30-second deadline. The system prompt repeated persona and follow-up instructions, and response validation revalidated the incoming transcript. Potential latency factors include provider reasoning, request size, network, and upstream queue time. The 28-second smoke result predates the War Room endpoint and cannot distinguish them.

On the same synthetic brief, submission and history, the first-turn system instruction was reduced from 1,138 to 638 UTF-8 bytes. At turn four it went from 1,219 to 666 bytes and the data block from 3,656 to 3,629 bytes. These are local prompt-builder sizes before the adapter's common instruction and transport JSON wrapping, not provider token counts. Full submission, rubric and previous answers are retained. The FAST cap is now 640 tokens. REASONING keeps 1,024 for the deeper follow-up, since completion budgets can include thinking tokens. Output truncation remains a `502 AI_OUTPUT_INVALID` failure.

Look for `war_room_question_timing` in server logs. It records status, mode, purpose, prompt byte sizes and duration in milliseconds for request validation (including reading the body and catalog lookup), prompt construction, provider call, structured output validation, and total server time. The provider duration includes adapter and transport work through parsing, with domain validation time subtracted. `null` means the stage was not reached. No timing fields are added to the public response.

After live testing is approved, compare the BE-04 baseline `739a5a5` and BE-04.1 in separately prepared local copies on the same machine. Keep the same model IDs, endpoint, deadline and fixed synthetic payloads. Leave effort unset on the baseline. Use `low`/`medium` on the optimized version and restart the server for the new configuration.

Use the [PowerShell War Room walkthrough](./api-contract.md#manual-war-room-smoke-test-in-powershell) with `AI_MODE=live` only for the approved test. Reuse the same synthetic first-question transcript and two contrasting answers across builds so generated first questions do not change the comparison inputs. Time the `Invoke-RestMethod` call with `Measure-Command` for end-to-end latency on both builds. On the optimized server, also note the per-stage timing. Compare successful schema validation, the quoted evidence and whether the follow-ups probe different claims. Record timeouts and invalid outputs alongside successful timings, and stop on `429` or `503` without retry. BE-04.1 has not run this benchmark.
