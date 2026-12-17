# Server-side AI provider

The War Room and Evaluation engines use one Node.js provider interface. `createAiProvider` selects mock, Gemini Native GenerateContent, Anthropic Messages, or OpenAI-compatible Chat Completions. Live transports share request preparation, deadline, bounded response reading and domain validation. Server callers use `@/lib/ai`, whose entry point has the Next.js `server-only` guard. [Next.js server and client module boundaries](https://nextjs.org/docs/app/getting-started/server-and-client-components#preventing-environment-poisoning)

`AiProvider.generate<T>` takes server-authored `systemInstructions`, user `input`, optional `context`, model `purpose`, `maxOutputTokens`, optional `timeoutMs`, optional `outputSchema`, and a required `validate` callback. It returns `{ mode, value }` after validation. The domain engines supply the output projection, prompt and validator. The adapter owns provider URLs, authentication, encoding and parsing.

The model receives submission data and context as JSON within a single `user` message. The server places its own instructions in Gemini's `systemInstruction`, Anthropic's `system`, or a Chat Completions `system` message.

## Configuration

Copy `.env.example` to `.env.local` if no local file exists, then use the following server environment settings.

| Variable | Value |
| --- | --- |
| `AI_MODE` | Explicit `mock` or `live`. A missing or unknown mode is a configuration error |
| `AI_PROVIDER` | `openai-compatible`, `anthropic`, or `gemini-native` in live mode. Omitting it preserves the OpenAI-compatible default |
| `AI_API_KEY` | Required for live. Private credential issued by the selected provider |
| `AI_BASE_URL` | Required for live. HTTPS base for the chosen profile below |
| `AI_GEMINI_AUTH_MODE` | Required for `gemini-native`. Use `google-api-key` or `xah-bearer` |
| `AI_MODEL_FAST` | Required for live. Provider model ID for routine questions and simpler work |
| `AI_MODEL_REASONING` | Required for live. Provider model ID for deeper follow-ups and evaluation. May equal `AI_MODEL_FAST` |
| `AI_REASONING_EFFORT_FAST` | Optional `low`, `medium`, or `high`. Native Gemini also accepts `minimal` on supported pinned models |
| `AI_REASONING_EFFORT_REASONING` | Same accepted levels as FAST, evaluated against the REASONING model |
| `AI_MAX_RETRIES` | Optional `0` (default) or `1`. Applies only to direct Google Gemini Native |

To switch providers, take the full profile below, set the selected provider's key in the local server environment and restart the server. A missing or blank effort lets the selected model use its default. Invalid live settings fail before transport. Keep `.env.local` Git-ignored and store credentials in server-only variables. The adapter rejects URL credentials, query strings, fragments and redirects.

### Google Gemini Native

The adapter accepts the official HTTPS origin or its `/v1beta` base. It sends `POST /v1beta/models/{model}:generateContent` with a Google AI Studio API key in `x-goog-api-key`. Use a bare model ID. [GenerateContent reference](https://ai.google.dev/api/generate-content) · [Google API keys](https://ai.google.dev/gemini-api/docs/api-key)

```dotenv
AI_MODE=live
AI_PROVIDER=gemini-native
AI_GEMINI_AUTH_MODE=google-api-key
AI_API_KEY=
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
AI_MODEL_FAST=gemini-flash-lite-latest
AI_MODEL_REASONING=gemini-flash-latest
AI_REASONING_EFFORT_FAST=
AI_REASONING_EFFORT_REASONING=
AI_TIMEOUT_FAST_MS=30000
AI_TIMEOUT_REASONING_MS=30000
```

Google lists both rolling aliases. Their backing versions can change, so leave both effort variables blank to use model defaults. For an explicitly approved pinned-model test, Google documents `gemini-3.5-flash-lite` with `minimal` and `gemini-3.8-flash` with `medium`, both with structured output. The adapter validates explicit levels against known model IDs and maps the values to `generationConfig.thinkingConfig.thinkingLevel` (for example, `MINIMAL` and `MEDIUM`). It omits thinking configuration with blank effort. [Model aliases](https://aistudio.google.com/docs/models#model-versions) · [Google Gemini Cookbook model listing](https://colab.research.google.com/github/google-gemini/cookbook/blob/main/quickstarts/Models.ipynb) · [Thinking levels](https://ai.google.dev/gemini-api/docs/thinking)

### XAH Gemini Native

Use an XAH credential. The adapter accepts `https://api.xah.io` or its `/v1beta` base and sends `Authorization: Bearer <XAH token>` to the documented native route. The XAH guide confirms the route, Bearer auth and a basic `contents[].parts[]` payload. It does not establish support for the two aliases below, `thinkingConfig`, `candidateCount`, `maxOutputTokens`, `responseMimeType` or `responseJsonSchema` on the configured model. Confirm the aliases with XAH before a smoke test. If either is unavailable, obtain approval for model IDs XAH confirms for the native endpoint. [XAH native provider routes](https://xah.io/llm-api/setup)

```dotenv
AI_MODE=live
AI_PROVIDER=gemini-native
AI_GEMINI_AUTH_MODE=xah-bearer
AI_API_KEY=
AI_BASE_URL=https://api.xah.io/v1beta
AI_MODEL_FAST=gemini-flash-lite-latest
AI_MODEL_REASONING=gemini-flash-latest
AI_REASONING_EFFORT_FAST=
AI_REASONING_EFFORT_REASONING=
AI_TIMEOUT_FAST_MS=30000
AI_TIMEOUT_REASONING_MS=30000
```

Each Gemini auth mode is restricted to its own origin. Configure the key issued for that origin. The adapter rejects mismatched hosts or base paths during setup and disables redirects. Gemini Native sends one candidate, a non-streaming request and `maxOutputTokens` of 640 (FAST question), 1,024 (REASONING question), or 3,072 (verdict). Confirm the effect of these caps on thinking and output completeness during a later live test.

### OpenAI-compatible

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

Gemini Native requests `responseMimeType: "application/json"` and sends `responseJsonSchema` for the War Room question and Final Verdict drafts. The projections reuse domain types and limits, bind the question to the current turn and persona, and use canonical rubric IDs and criterion counts in the verdict. They omit the v1 envelope, total score and practice notice. The provider accepts one candidate with `finishReason: "STOP"`, concatenates visible text parts, discards thinking parts, and rejects blocked, empty, malformed or truncated output. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [GenerateContent reference](https://ai.google.dev/api/generate-content)

OpenAI-compatible and Anthropic use prompt instructions to request JSON. All three live transports and mock mode use the same evidence draft. A citation contains `source` and `quote`, plus a one-based `turn` for answer evidence. The Backend rejects supplied offsets on the draft, resolves a unique exact occurrence in the selected source, and computes UTF-16 `start` and `end` before the existing domain validators run. The scoring engine computes the total and sets the practice notice.

The shared adapter caps the engine output target at 8,192 tokens, history at 16 entries, serialized payload at 128 KiB and response body at 256 KiB. A failed generation returns the sanitized BE-01 error for that attempt. Both HTTP routes apply the [Arena protections](./security.md) before invoking generation.

| Event | Public code | HTTP status |
| --- | --- | --- |
| Missing or invalid configuration, upstream 401/403, network failure, overload or general upstream 5xx | `AI_UNAVAILABLE` | 503 |
| Upstream 429 | `RATE_LIMITED` | 429 |
| Local deadline exceeded or Anthropic gateway timeout | `AI_TIMEOUT` | 504 |
| Malformed, incomplete or invalid structured output | `AI_OUTPUT_INVALID` | 502 |
| Invalid server request options or Anthropic 400/404/413/422 | `INTERNAL_ERROR` | 500 |

Handlers use `AiProviderError.status` and `toResponseBody()` for the v1 error envelope. The adapter ignores raw upstream error bodies. Live transports log `ai_provider_request` with provider, sanitized model ID, purpose, effective `timeoutMs`, upstream HTTP status, timing and sanitized error code. Gemini Native and Anthropic record numeric input, output and thinking token counts when available. The route logs separately record the public HTTP status. Logs exclude request and response content, credentials, transcript and thinking blocks. [Claude API errors](https://platform.claude.com/docs/en/api/errors)

### Diagnosing invalid AI output

Find `ai_provider_request` by its server-generated `requestId`. The same ID appears in `war_room_question_timing` and links a verdict response validation failure in `arena_verdict_response` to its provider attempt. Logs give the provider, requested model, FAST or REASONING purpose, task, and question turn when applicable. The client session ID is never used as a log correlation ID.

| Stage | What failed | Example categories |
| --- | --- | --- |
| `provider_body`, `provider_json` | Bounded response reader or JSON parsing of the upstream envelope | `PROVIDER_BODY_INVALID`, `JSON_INVALID` |
| `provider_envelope` | Transport could not extract completed visible text | `PROVIDER_ENVELOPE_INVALID`, `PROVIDER_OUTPUT_BLOCKED`, `PROVIDER_OUTPUT_TRUNCATED` |
| `output_json` | Visible text could not be parsed as JSON | `JSON_INVALID` |
| `output_shape` | Parsed object failed validation of required fields, types, enums, lengths or bounds | `REQUIRED_FIELD_MISSING`, `FIELD_TYPE_INVALID`, `ENUM_INVALID` |
| `domain_validation` | The draft conflicts with canonical turn order, grounded evidence, follow-up or scoring rules | `PERSONA_MISMATCH`, `EVIDENCE_QUOTE_NOT_FOUND`, `EVIDENCE_QUOTE_AMBIGUOUS`, `FOLLOW_UP_REFERENCE_INVALID`, `RUBRIC_CRITERION_INVALID`, `SCORE_OUT_OF_RANGE` |
| `response_envelope` | The verdict handler rejected the assembled v1 response | `SESSION_ID_MISMATCH`, `CHALLENGE_ID_MISMATCH` |

An upstream non-2xx or network failure uses the existing transport error code. An upstream 200 with `outputValidation` in the log indicates a failure during response reading or validation. A quote that occurs more than once in the selected source produces this entry in `outputValidation`:

```json
{
  "stage": "domain_validation",
  "category": "EVIDENCE_QUOTE_AMBIGUOUS",
  "rule": "evidence_quote_ambiguous",
  "path": "question.evidence.quote"
}
```

The adapter logs up to eight diagnostics from known rules. It limits paths to recognized schema field names and array indices. Unknown keys, validator messages, field values, quotes, prompts, full responses and credentials are excluded. For reproduction, use a stub with synthetic input and add one controlled discrepancy at a time. The public error remains HTTP 502 with `AI_OUTPUT_INVALID`.

### Gemini schema projection audit

| Constraint | Gemini projection | Server validation |
| --- | --- | --- |
| Draft shape | Required fields, closed objects, enums, separate evidence branches, array lengths and numeric bounds | JavaScript types, required fields, allowed keys, enums and numeric checks |
| Text | String type | Nonblank content and UTF-16 length limits. Gemini does not enforce string length constraints during constrained decoding. |
| War Room | Exact turn and persona. Submission evidence in turn one, latest-answer evidence and matching follow-up number thereafter. | Turn and persona order, distinct substantive questions, latest-answer reference, and verbatim evidence with exact UTF-16 offsets into the actual source |
| Verdict | Canonical criterion ID enum and count, common upper score bound based on the largest scale, and priority range 1–5 | Exact rubric coverage with distinct IDs, the score range for each individual criterion, and action priorities matching array order |
| Public response | Only generated draft fields. No session or challenge ID, mode, total score, or practice notice. | The server attaches envelope identity and mode, computes the weighted total and attaches the notice. The verdict route validates the assembled response. |

The projection is sent to Gemini with the request. The server resolves each draft quote with case-sensitive, contiguous matching in the exact submission or selected answer. It preserves whitespace, punctuation and Unicode representation. It rejects no match and multiple matches, including overlapping occurrences. JavaScript string indices give the zero-based UTF-16 offsets, and the existing validators still verify the exact slice. Verdict action order and score-to-criterion relationships are enforced by the Backend. BE-08.5F identified an AI-supplied offset mismatch. The new draft removes that responsibility from the model. Live behavior after this change has yet to be measured. [Gemini structured output constraints](https://ai.google.dev/gemini-api/docs/structured-output#limitations)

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

The provider deadline covers headers and response body for all live transports. The adapter aborts transport on expiry, clears the timer when the request settles and returns `504 AI_TIMEOUT` for a local deadline. Network failures retain `503 AI_UNAVAILABLE`. Admission still counts the attempt toward the existing quota. In-flight requests occupy a concurrency slot and suppress duplicates. The guard releases the slot and failed snapshot reservation when the timed-out attempt settles. A later user-initiated request remains subject to the same limits.

The incoming body read deadline is 10 seconds, before AI generation begins. The application has no separate overall route deadline. End-to-end time includes ingress, body reading, application work and the provider wait. Mock E2E uses a 5-second HTTP client deadline inside a 45-second test budget. Earlier live diagnostics used a 35-second client deadline, which would end before either experimental provider deadline. Verify browser or API client, proxy and hosting execution limits before using a longer deadline. Hosting behavior at 60 or 90 seconds remains unverified.

A longer deadline gives the upstream more time to finish. Inference speed stays the same, and users and queued requests may wait longer.

## Retry policy

`AI_MAX_RETRIES=0` preserves the single-attempt default. `AI_MAX_RETRIES=1` permits one retry after an HTTP 503 from the direct Google Gemini Native endpoint. Invalid values fail live configuration. XAH, OpenAI-compatible and Anthropic keep one attempt. Mock ignores live configuration and stays network-free. The adapter uses the actual upstream HTTP status. Network errors, 400/401/403/404/429/502/504, local timeouts, blocked responses, malformed JSON and invalid draft or evidence fail through the existing error paths. [Gemini retry guidance](https://ai.google.dev/gemini-api/docs/troubleshooting#retry-strategy)

After an eligible 503, the adapter waits 1,000 ms plus uniformly sampled integer jitter from 0 through 500 ms. A valid `Retry-After` with a longer delay takes precedence. Both delta seconds and HTTP dates are accepted. Backoff must leave at least 1,000 ms before the original deadline for the second request and its body. The adapter checks again after waiting. The same abort signal and monotonic deadline cover both attempts and the wait. A client cancellation propagated by the server cancels the wait or in-flight fetch. [HTTP Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after)

Both Arena routes share a process-local allowance. A generation uses one unit at admission, which preserves the existing behavior. An actual retry takes one additional unit immediately before dispatch. Exhaustion preserves the first 503. Standalone adapter callers need an explicit retry-budget callback. The concurrency slot and duplicate reservation stay active throughout both attempts and backoff. Provider charges may apply to either attempt. Local accounting neither guarantees exactly-once billing nor guarantees availability. Retry cannot correct a prompt or invalid evidence. [Arena protection](./security.md)

The existing `ai_provider_request` entry keeps the same diagnostic request ID and adds attempt numbers, upstream statuses, remaining deadline, attempt count, retry eligibility, delay and outcome. `providerMs` measures the entire provider operation. `headersMs` measures from the start of the operation to the final attempt's response headers when available. Logs omit upstream error bodies and raw Retry-After headers.

## Verification and live smoke prerequisites

Run `npm test` for the mock provider, all three live transport configurations with injected HTTP responses, and domain regression coverage. Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm run test:e2e` for project and backend HTTP checks. The automated tests require no provider connection.

A controlled live smoke test requires an approved provider endpoint, a scoped credential, supported FAST and REASONING model IDs, outbound HTTPS access and an agreed spend limit. BE-08.2A observed roughly 60 seconds to complete a minimal Gemini request through the OpenAI-compatible transport and a 30-second timeout on the War Room path. BE-08.2B and BE-08.5A validate the Anthropic and Gemini native transports with stubs. Native live credential access, latency, output quality and token usage still require approved tests.

## War Room latency and live comparison

Before BE-04.1, a valid live turn already sent one request and let the provider select its default reasoning effort. The caps were 768 FAST and 1,024 REASONING completion tokens with a 30-second deadline. The system prompt repeated persona and follow-up instructions, and response validation revalidated the incoming transcript. Potential latency factors include provider reasoning, request size, network, and upstream queue time. The 28-second smoke result predates the War Room endpoint and cannot distinguish them.

On the same synthetic brief, submission and history, the first-turn system instruction was reduced from 1,138 to 638 UTF-8 bytes. At turn four it went from 1,219 to 666 bytes and the data block from 3,656 to 3,629 bytes. These local prompt-builder sizes precede the adapter's common instruction and JSON wrapping. Full submission, rubric and previous answers are retained. The OpenAI-compatible FAST cap is 640 tokens and REASONING uses 1,024 for the deeper follow-up. The Anthropic transport adds the thinking allowance from the table above. Output truncation remains a `502 AI_OUTPUT_INVALID` failure.

Look for `war_room_question_timing` in server logs. It records status, mode, purpose, prompt byte sizes and duration in milliseconds for request validation (including reading the body and catalog lookup), prompt construction, provider call, structured output validation, and total server time. The provider duration includes adapter and transport work through parsing, with domain validation time subtracted. `null` means the stage was not reached. No timing fields are added to the public response.

### Turn objectives and transcript coverage

Turn 1 probes target users, expected value or resource feasibility. Turn 2 follows a claim, assumption or contradiction in the first answer and asks for a concrete check. Turn 3 uses the latest answer to pursue a risk, metric, data gap or alternative the first two questions left underexplored. Turn 4 probes an implementation decision suited to the challenge, such as an edge case, testing or recovery. It revisits time or staffing only when there is a new technical consequence.

The prompt uses the existing question-and-answer history to identify covered topics. It sends no topic labels or additional provider request. The engine still rejects repeated normalized question text and requires evidence from the latest answer after Turn 1. Topic diversity and follow-up depth are prompt instructions and still require live review.

BE-08.5L replayed the same synthetic submission and answered history from BE-08.5K through both prompt builders. The table measures UTF-8 bytes before the common adapter instructions, JSON wrapping and native schema. The input data size stayed the same in every case.

| Prompt | System before | System after | Input data |
| --- | ---: | ---: | ---: |
| Turn 1 | 694 | 669 | 3,428 |
| Turn 2 | 725 | 798 | 3,817 |
| Turn 3 | 705 | 792 | 4,139 |
| Turn 4 | 722 | 878 | 4,509 |
| Final Verdict | 1,651 | 1,698 | 5,448 |

The stub tests verify the instructions, transcript and rubric in the provider request and validate returned fixtures. BE-08.5L did not measure provider tokens, latency or live output quality.

After live testing is approved, compare the BE-04 baseline `739a5a5` and BE-04.1 in separately prepared local copies on the same machine. Keep the same model IDs, endpoint, deadline and fixed synthetic payloads. Leave effort unset on the baseline. Use `low`/`medium` on the optimized version and restart the server for the new configuration.

Use the [PowerShell War Room walkthrough](./api-contract.md#manual-war-room-smoke-test-in-powershell) with `AI_MODE=live` only for the approved test. Reuse the same synthetic first-question transcript and two contrasting answers across builds so generated first questions do not change the comparison inputs. Time the `Invoke-RestMethod` call with `Measure-Command` for end-to-end latency on both builds. On the optimized server, also note the per-stage timing. Compare successful schema validation, the quoted evidence and whether the follow-ups probe different claims. Record timeouts and invalid outputs alongside successful timings, and stop on `429` or `503` without retry. BE-04.1 has not run this benchmark.
