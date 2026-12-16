# Server-side AI provider

BE-03 supplies a Node.js adapter for the future Arena handlers. Server callers import `createAiProvider`, `AiProviderError` and the interface types from `@/lib/ai`. The entry point uses Next.js's `server-only` guard. The implementation also depends on Node.js built-ins. [Next.js server and client module boundaries](https://nextjs.org/docs/app/getting-started/server-and-client-components#preventing-environment-poisoning)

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

Keep `.env.local` out of Git and secrets out of `NEXT_PUBLIC_*` variables. Set the URL to an operator-approved provider. Redirects are rejected so the adapter sends credentials only to the configured endpoint.

**Live** sends one non-streaming Chat Completions request through native `fetch` with Bearer auth, `system` and `user` roles, `max_completion_tokens`, `stream: false` and `n: 1`. The provider must support this subset, including the system role and completion token field. Some compatible services or models use other token-limit fields, roles or output envelopes and will need a verified adapter change. No provider or model is selected by BE-03. [Chat Completions request and response format](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

**Mock** runs locally and returns `mode: "mock"`. Its default fixture is `{ "message": "Simulated AI response." }`. Server tests can inject a domain fixture or a named failure when creating the provider. Mock runs use the same validator as live runs. Display mock results as **Simulated AI** when wiring a UI.

## Validation and failure handling

Live results must contain exactly one completed assistant choice with `finish_reason: "stop"`, no refusal and JSON text in `message.content`. The adapter parses the HTTP envelope and then parses the model text. The caller's validator checks the parsed value before use. Blank content, truncation, malformed JSON, invalid shape and validator failures map to `AI_OUTPUT_INVALID`. This path uses instructions and local validation, so API-level JSON Schema support is optional.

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

A controlled live smoke test requires an approved provider endpoint, a scoped credential, supported FAST and REASONING model IDs, outbound HTTPS access and an agreed spend limit. From an authorized server-side harness, use synthetic input and a small output cap, validate the response with the intended BE-01 schema, and check relevant output changes for contrasting inputs. No live call was made in BE-03. The production application currently exposes the existing challenge GET routes.
