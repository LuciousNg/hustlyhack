# Hustlyspace integration contract

## Observed integration points

The product owner observed these routes and controls while using the organizer's demo account. They are inputs to the proposal. Confirm route ownership and behavior with Hustlyspace before integration.

| Observed route | Observed purpose |
| --- | --- |
| `/` | Competition discovery |
| `/projects` | Projects |
| `/your-activities` | Personal activity |
| `/c/{shortCode}` | Competition detail, with **Register** and **Find teammates** |
| `/competition/{UUID}/apply` | Registration |
| `/competition/{UUID}/pool` | Team matching |
| `/competition/{UUID}/admin` | Organizer dashboard, including Rules & submissions, Round information, Submission guide, Guide file and Rule items |

The observed Frontend appears to use Next.js. Confirm its stack and integration boundary with the owner before planning a native implementation.

## MVP architecture

- **Implemented:** the server-owned challenge catalog, War Room, Verdict and API v1. A pure navigation helper parses the proposed metadata, chooses a challenge ID against the existing catalog, and builds an allowlisted return link.
- **Proposed:** add a practice entry near the competition detail actions. It links to the Shadow-Arena `/arena` page on the approved deployment. Shadow-Arena shows the selected challenge or its general catalog and offers an explicit return link when it has a valid competition short code. The current Arena page has yet to wire this helper into the interface.
- **Needs Hustlyspace confirmation:** entry point and copy, competition metadata values, stable reference and short code, source labels and usage rights, host origin, deployment URL, URL behavior, and who owns each release gate. Organizer materials stay out of scope until the respective rights and publication workflow are confirmed.

The MVP is an anonymous Enhance feature. The browser uses the Shadow-Arena API independently of Hustlyspace login, organizer and registration flows. The navigation query belongs to `/arena`. Existing challenge and Arena API endpoints keep their v1 request and response formats.

## Deep link contract

Pass values as query parameters, encoded with `URLSearchParams`. Values are case-sensitive, decoded once and validated without trimming. The listed string limits are measured after decoding. Each recognized field can occur at most once.

| Field | Required | Type and allowed values |
| --- | --- | --- |
| `source` | Yes | String, exactly `hustlyspace` (11 characters). It indicates intended attribution. |
| `competitionRef` | Yes | Opaque competition reference, 1–64 ASCII characters. Starts with a letter or digit. Remaining characters may be letters, digits, hyphens or underscores. It is neither a lookup key for Hustlyspace APIs nor proof of identity. |
| `competitionType` | Yes | String enum, up to 16 characters. `hackathon`, `case-competition`, `pitch-startup`, `debate-mun`, `research-paper`. |
| `challengeId` | No | Existing v1 challenge ID format, 1–64 characters, lowercase ASCII letters and digits separated by single hyphens. A syntactically valid ID still needs a catalog match. |
| `competitionShortCode` | No | Public competition path segment, 1–64 ASCII characters, same alphabet as `competitionRef`. Keep its original case. |
| `lang` | No | String enum, 2 characters. `vi` or `en`. A display hint for Frontend. |
| `theme` | No | String enum, up to 6 characters. `system`, `light` or `dark`. A display hint for Frontend. |

When none of these fields is present, treat the visit as a direct Arena visit and show the catalog. If a required field is missing or any known field is repeated, empty or invalid, discard the metadata and show the catalog without a host return link. Missing display hints leave the Arena defaults in effect. Extra query keys are ignored and excluded from resolved metadata.

Synthetic example. The domain and competition identifiers below are placeholders.

```text
https://shadow-arena.example/arena?source=hustlyspace&competitionRef=demo-hackathon-01&competitionType=hackathon&challengeId=campus-room-pilot&competitionShortCode=Demo-Cup_01&lang=vi&theme=system
```

## Challenge selection and return navigation

If the link specifies `challengeId`, use it only when it exists in the canonical catalog. A well-formed ID that is absent from the catalog falls back to the general catalog. This gives the sender an explicit practice selection across competition types. The selection carries no official competition association.

Without an explicit ID, use the following suggestions. A missing catalog entry also falls back to the catalog.

| Competition type | Default |
| --- | --- |
| Hackathon | `campus-room-pilot`, a synthetic product exercise with a simulation rubric |
| Case Competition | General catalog |
| Pitch / Startup | General catalog |
| Debate / MUN | General catalog |
| Research / Paper | General catalog |

Show source and rubric status from the catalog response. Avoid inventing a challenge or deriving an official rubric from the competition type or reference. Retain the practice notice on Final Verdict.

For valid metadata with a short code, the helper builds only the fixed HTTPS origin plus `/c/` and the validated segment. The example above yields `https://www.hustlyspace.com/c/Demo-Cup_01`. With a missing short code or invalid metadata, omit the host return link. A syntactically valid code may refer to a page that does not exist. The helper performs no host lookup. The destination contains no practice data and ignores query parameters such as `returnUrl`, `origin` or `redirect`. Render it as a user-initiated link. [OWASP redirect guidance](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)

## Frontend and API handoff

Use the [official Backend handoff](backend-handoff.md#10-hustlyspace-integration-contract) for exact helper signatures, a Next.js integration snippet and session handling. This document records the host-side navigation agreement and rollout checklist.

1. Pass decoded query parameters to `resolveHustlyspaceNavigation(query, catalog)` from `@/lib/hustlyspace-integration`. Use the validated challenge list from `GET /api/challenges`, or pass the canonical repository output in a server component. Preserve duplicate values when adapting Next.js page `searchParams` so validation can reject them.
2. When `selectedChallengeId` is present, open that practice challenge. Otherwise show the general Arena catalog. Display the return link only when `returnHref` exists. Use optional `lang` and `theme` as display hints when supported.
3. Start a normal anonymous practice session. Send its session ID, selected challenge ID, submission and transcript to the existing endpoints. Keep the integration metadata in the navigation layer. It should not be added to API queries, request bodies, AI prompts or usage logs.

Example API requests with synthetic data:

```text
GET /api/challenges
GET /api/challenges/campus-room-pilot
POST /api/arena/question
Content-Type: application/json
```

```json
{
  "sessionId": "demo-practice-01",
  "challengeId": "campus-room-pilot",
  "submission": "Pilot a shared booking queue using synthetic schedules.",
  "turns": []
}
```

For later questions, append each returned question with its answer and preserve the evidence offsets. Send the complete four-answer snapshot to `POST /api/arena/verdict` using the same request shape. Use the response mode for live or simulated labeling, and show the rubric and practice notice with the score. [API v1 contract](./api-contract.md) · [Full synthetic exchange](./verdict-http-example.json)

## Module boundaries

| Module | Dependencies and reuse |
| --- | --- |
| Shared contracts and navigation helper | Domain types, the v1 challenge ID validator and the caller's catalog IDs. Safe to import independently of server credentials, React and providers. |
| Challenge repository | Canonical fixtures and domain validation. Supplies challenge and rubric independently of Hustlyspace. |
| War Room and evaluation engines | v1 types, canonical challenge or repository, domain validation, prompts, evidence resolution and the provider interface. The evaluation path computes the weighted total in code. |
| Provider adapters | Node.js runtime, server environment, bounded provider transport and output validation. |
| API handlers | HTTP body parsing and validation, catalog lookup, AI engines and request protections. Keep the existing handlers as the server boundary if integrated natively. |

A future native Next.js integration could mount the Arena pages and API under an agreed host namespace and reuse these modules within the owner-approved Node runtime. Confirm route collisions, alias resolution, hosting duration, quotas, origin and browser error handling. A same-origin reverse proxy queues requests through the host, so confirm path rewrites, request-body limits, timeout, cancellation and provider-origin protection. If iframe is considered, confirm both sites' framing policies, sandbox and navigation behavior, and availability of any needed storage or cookies. Keep current headers and origin policy until a specific integration has been reviewed.

## Privacy and rollout

Use only public competition navigation metadata agreed with the host and synthetic test fixtures. Query strings can appear in browser history and infrastructure logs, so the host should send only these fields. Never include email, profile data, JWTs, participant lists, team data, official submissions or official results. The module performs no Hustlyspace API or database reads. Practice submissions, transcripts and scores stay within the Arena flow and are not sent back to organizers.

- [ ] Confirm the permitted public competition reference, short-code format and route, type mapping, approved source labels and placement of the practice link.
- [ ] Confirm the Shadow-Arena deployment origin, same-origin routing or proxy decision, timeouts and anonymous traffic budget. Keep private Preview and live-release protections as applicable.
- [ ] Before enabling anonymous live AI, verify hosted shared admission and provider budgets, including retry, alongside ingress controls and Gemini quotas. [Public live release gate](./vercel-deployment.md#public-live-release-gate)
- [ ] Test a synthetic link, unknown challenge, invalid and missing metadata, direct Arena visit, short-code return and a full mock practice on approved hosts.
- [ ] Confirm privacy and retention expectations, material permissions, user-facing disclaimer and owner approval before enabling real contest links.

| Target | Proposed deliverable |
| --- | --- |
| Month 1 | Agree metadata and return path, then wire and verify synthetic deep links in protected Preview. |
| Month 2 | Run an owner-approved limited pilot for selected competitions, with validated traffic limits, provenance labels and error recovery. |
| Month 3 | Review pilot evidence and decide whether to retain deep links or implement a native or proxy integration after a separate approval. |
