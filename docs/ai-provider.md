# Server-side AI provider

The War Room and Evaluation engines use one Node.js provider interface. `createAiProvider` selects the mock or a live transport. Native Anthropic Messages and OpenAI-compatible Chat Completions share request preparation, deadline, bounded response reading and domain validation. Server callers use `@/lib/ai`, whose entry point has the Next.js `server-only` guard. [Next.js server and client module boundaries](https://nextjs.org/docs/app/getting-started/server-and-client-components#preventing-environment-poisoning)

`AiProvider.generate<T>` takes server-authored `systemInstructions`, user `input`, optional `context`, model `purpose`, `maxOutputTokens`, optional `timeoutMs` and a required `validate` callback. It returns `{ mode, value }` after validation. The caller includes the expected output shape in its instructions and can use a BE-01 validator through a closure with the canonical challenge and request. For example, wrap the proposed question in server-owned response fields, call `validateQuestionResponse`, and extract the validated question. The adapter has no knowledge of judge roles, scoring rules or session progression.

The model receives submission data and context as JSON within a single `user` message. Only the server supplies the system instructions, sent as a top-level `system` string to Anthropic or a `system` message to Chat Completions. The domain engines own the purpose, prompt and validator. The adapter owns provider URLs, auth, encoding and parsing.

## Configuration

Copy `.env.example` to `.env.local` if no local file exists, then use the following server environment settings.

| Variable | Value |
| --- | --- |
| `AI_MODE` | Explicit `mock` or `live`. A missing or unknown mode is a configuration error |
| `AI_PROVIDER` | `openai-compatible` or `anthropic` in live mode. Omitting it preserves the OpenAI-compatible default |
| `AI_API_KEY` | Required for live. Private credential issued by the selected provider |
| `AI_BASE_URL` | Required for live. HTTPS base for the chosen profile below |
| `AI_MODEL_FAST` | Required for live. Provider model ID for routine questions and simpler work |
| `AI_MODEL_REASONING` | Required for live. Provider model ID for deeper follow-ups and evaluation. May equal `AI_MODEL_FAST` |
| `AI_REASONING_EFFORT_FAST` | Optional `low`, `medium`, or `high`. Both profiles below start at `low` |
| `AI_REASONING_EFFORT_REASONING` | Optional `low`, `medium`, or `high`. Both profiles below start at `medium` |

To switch providers, take the full profile below, set the selected provider's key in the local server environment and restart the server. A missing or blank effort lets the selected model use its default. Invalid live settings fail before transport. Keep `.env.local` Git-ignored and store credentials in server-only variables. The adapter rejects URL credentials, query strings, fragments and redirects.

### Gemini or OpenAI-compatible

The adapter appends `/chat/completions` to the trusted HTTPS base including its version prefix. It sends one non-streaming request with Bearer auth, `max_completion_tokens`, `n: 1` and optional `reasoning_effort`. Models on other compatible services must support these fields and the OpenAI-style response envelope. [Chat Completions reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Gemini OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai#thinking)

```dotenv
AI_MODE=live
AI_PROVIDER=openai-compatible
AI_API_KEY=
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_MODEL_FAST=gemini-3.8-flash
AI_MODEL_REASONING=gemini-3.8-flash
AI_REASONING_EFFORT_FAST=low
AI_REASONING_EFFORT_REASONING=medium
```

### Native Anthropic Messages

```dotenv
AI_MODE=live
AI_PROVIDER=anthropic
AI_API_KEY=
AI_BASE_URL=https://api.anthropic.com
AI_MODEL_FAST=claude-haiku-5-5
AI_MODEL_REASONING=claude-sonnet-5-5
AI_REASONING_EFFORT_FAST=low
AI_REASONING_EFFORT_REASONING=medium
```

The native transport sends credentials only to `https://api.anthropic.com` and normalizes the root, `/v1` and `/v1/messages` to the same Messages URL. It uses `x-api-key` with the fixed `anthropic-version: 2026-10-21` header, a top-level `system` string and one `user` message. Both listed model IDs support adaptive thinking and the documented effort levels. The adapter sends effort as `output_config.effort` and requests adaptive thinking with `display: "omitted"`. [API versions](https://platform.claude.com/docs/en/api/versioning), [Messages reference](https://platform.claude.com/docs/en/api/messages/create), [Claude models](https://platform.claude.com/docs/en/models/overview), [Effort](https://platform.claude.com/docs/en/build-with-claude/effort), [Thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)

Adaptive thinking and visible text share Anthropic's `max_tokens`. The transport adds an allowance to the engine's output target. These starting budgets limit total output. Actual thinking and JSON lengths depend on the request and require live validation. [Effort and output limits](https://platform.claude.com/docs/en/build-with-claude/effort)

| Task | Purpose | Engine output target | Anthropic `max_tokens` |
| --- | --- | ---: | ---: |
| War Room turns 1 and 3 | FAST | 640 | 2,688 |
| War Room turns 2 and 4 | REASONING | 1,024 | 5,120 |
| Final Verdict | REASONING | 3,072 | 7,168 |

### Mock mode

Set `AI_MODE=mock` and restart the server to run locally without credentials. The adapter selects mock before reading live provider settings and returns `mode: "mock"`. Tests can inject a fixture or named failure. Mock outputs pass through the same domain validators. The UI labels this mode **Simulated AI**.

## Validation and failure handling

OpenAI-compatible responses require a single completed assistant choice with `finish_reason: "stop"` and JSON text. Anthropic responses require an assistant message with `stop_reason: "end_turn"`. The parser concatenates text blocks in order, discards `thinking` and `redacted_thinking`, and rejects unexpected blocks, refusal, truncation and empty output. [Claude stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)

Both transports request JSON through the prompt and parse it strictly after receipt. Domain validators remain responsible for response shape, rubric, score bounds and evidence references. The imperative validators do not expose a JSON Schema to reuse as `output_config.format`. The Anthropic profile therefore relies on post-response validation and avoids a second schema that could drift from v1. [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

The shared adapter caps the engine output target at 8,192 tokens, history at 16 entries, serialized payload at 128 KiB and response body at 256 KiB. A failed generation returns the sanitized BE-01 error for that attempt. Both HTTP routes apply the [Arena protections](./security.md) before invoking generation.

| Event | Public code | HTTP status |
| --- | --- | --- |
| Missing or invalid configuration, upstream 401/403, network failure, overload or general upstream 5xx | `AI_UNAVAILABLE` | 503 |
| Upstream 429 | `RATE_LIMITED` | 429 |
| Local deadline exceeded or Anthropic gateway timeout | `AI_TIMEOUT` | 504 |
| Malformed, incomplete or invalid structured output | `AI_OUTPUT_INVALID` | 502 |
| Invalid server request options or Anthropic 400/404/413/422 | `INTERNAL_ERROR` | 500 |

Handlers use `AiProviderError.status` and `toResponseBody()` for the v1 error envelope. The adapter ignores raw upstream error bodies. Both transports log `ai_provider_request` with provider, sanitized model ID, purpose, effective `timeoutMs`, upstream HTTP status, timing and sanitized error code. Anthropic usage is recorded when available. The route logs separately record the public HTTP status. Logs exclude request and response content, credentials, transcript and thinking blocks. [Claude API errors](https://platform.claude.com/docs/en/api/errors)

## Timeout policy

| Server variable | Applies to | Default |
| --- | --- | ---: |
| `AI_TIMEOUT_FAST_MS` | War Room turns 1 and 3 | 30,000 ms |
| `AI_TIMEOUT_REASONING_MS` | War Room turns 2 and 4 and Final Verdict | 30,000 ms |

Both variables accept whole decimal integers from `1000` through `120000`. Omitting a setting uses its default. An explicitly blank or invalid value fails live configuration with `503 AI_UNAVAILABLE` before any upstream request. Mock mode skips live timeout and credential configuration. Purpose selects the deadline even when both purposes share one model ID. The existing optional `timeoutMs` argument for direct server-side diagnostics remains an override with its original 1–60,000 ms bounds. The HTTP engines use the purpose policy.

For a proposed local experiment, set the following in `.env.local` and restart the server.

```dotenv
AI_TIMEOUT_FAST_MS=60000
AI_TIMEOUT_REASONING_MS=90000
```

The provider deadline covers headers and response body for both transports. The adapter aborts transport on expiry, clears the timer when the request settles and returns `504 AI_TIMEOUT` for a local deadline. Network failures retain `503 AI_UNAVAILABLE`. Admission still counts the attempt toward the existing quota. In-flight requests occupy a concurrency slot and suppress duplicates. The guard releases the slot and failed snapshot reservation when the timed-out attempt settles. A later user-initiated request remains subject to the same limits.

The incoming body read deadline is 10 seconds, before AI generation begins. The application has no separate overall route deadline. End-to-end time includes ingress, body reading, application work and the provider wait. Mock E2E uses a 5-second HTTP client deadline inside a 45-second test budget. Earlier live diagnostics used a 35-second client deadline, which would end before either experimental provider deadline. Verify browser or API client, proxy and hosting execution limits before using a longer deadline. Hosting behavior at 60 or 90 seconds remains unverified.

A longer deadline gives the upstream more time to finish. Inference speed stays the same, and users and queued requests may wait longer.

## Verification and live smoke prerequisites

Run `npm test` for the mock provider, injected HTTP responses, both live transport configurations and domain regression coverage. Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm run test:e2e` for project and backend HTTP checks. The automated tests require no provider connection.

A controlled live smoke test requires an approved provider endpoint, a scoped credential, supported FAST and REASONING model IDs, outbound HTTPS access and an agreed spend limit. BE-08.2A observed roughly 60 seconds to complete a minimal Gemini request and a 30-second timeout on the War Room path. BE-08.2B validates Anthropic transport and domain behavior with stubs. Claude credential access, performance, output quality and token usage in production still require an approved live test.

## War Room latency and live comparison

Before BE-04.1, a valid live turn already sent one request and let the provider select its default reasoning effort. The caps were 768 FAST and 1,024 REASONING completion tokens with a 30-second deadline. The system prompt repeated persona and follow-up instructions, and response validation revalidated the incoming transcript. Potential latency factors include provider reasoning, request size, network, and upstream queue time. The 28-second smoke result predates the War Room endpoint and cannot distinguish them.

On the same synthetic brief, submission and history, the first-turn system instruction was reduced from 1,138 to 638 UTF-8 bytes. At turn four it went from 1,219 to 666 bytes and the data block from 3,656 to 3,629 bytes. These local prompt-builder sizes precede the adapter's common instruction and JSON wrapping. Full submission, rubric and previous answers are retained. The OpenAI-compatible FAST cap is 640 tokens and REASONING uses 1,024 for the deeper follow-up. The Anthropic transport adds the thinking allowance from the table above. Output truncation remains a `502 AI_OUTPUT_INVALID` failure.

Look for `war_room_question_timing` in server logs. It records status, mode, purpose, prompt byte sizes and duration in milliseconds for request validation (including reading the body and catalog lookup), prompt construction, provider call, structured output validation, and total server time. The provider duration includes adapter and transport work through parsing, with domain validation time subtracted. `null` means the stage was not reached. No timing fields are added to the public response.

After live testing is approved, compare the BE-04 baseline `739a5a5` and BE-04.1 in separately prepared local copies on the same machine. Keep the same model IDs, endpoint, deadline and fixed synthetic payloads. Leave effort unset on the baseline. Use `low`/`medium` on the optimized version and restart the server for the new configuration.

Use the [PowerShell War Room walkthrough](./api-contract.md#manual-war-room-smoke-test-in-powershell) with `AI_MODE=live` only for the approved test. Reuse the same synthetic first-question transcript and two contrasting answers across builds so generated first questions do not change the comparison inputs. Time the `Invoke-RestMethod` call with `Measure-Command` for end-to-end latency on both builds. On the optimized server, also note the per-stage timing. Compare successful schema validation, the quoted evidence and whether the follow-ups probe different claims. Record timeouts and invalid outputs alongside successful timings, and stop on `429` or `503` without retry. BE-04.1 has not run this benchmark.
