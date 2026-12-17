# HUSTLY SHADOW-ARENA

**AI War Room — Nơi bạn được thử thách trước khi bị thử thách thật.**

> Don't just compete. Train, challenge, and prove yourself!

HUSTLY SHADOW-ARENA is an ENHANCE product proposal for HACK@HUSTLY 2026. It turns appropriately licensed past contest materials and explicitly labeled simulated challenges into structured practice sessions for students preparing for competitions.

**Status** — The frontend includes the challenge catalog, challenge details and Solo Sprint with browser-local draft persistence. The server supports challenge discovery, grounded War Room questions, adaptive follow-ups and weighted Final Verdict evaluation in mock and live modes.

The War Room uses the server catalog, question API and verdict API. After four answers you can review a validated scorecard and revise your draft. Live end-to-end verification and public deployment remain pending.

### Try Solo Sprint

Open `/arena`, select a challenge and choose **Start Solo Sprint**. The workspace at `/arena/[challengeId]/sprint` lets you consult the brief and rubric, start or pause the countdown, and edit a response. The timer runs across reloads until paused or expired. At zero you can keep editing. Entry requires nonblank text and allows up to 6,000 characters in the Sprint editor. The v1 API accepts up to 16,000 UTF-16 code units.

Each challenge stores its current draft and timer in this browser’s localStorage. Reloading returns to editing. Use public or fictional material only. Anyone with access to the browser profile may read the draft, and clearing site data removes it. If saving fails, copy the response before leaving. Use one tab per challenge to avoid overwriting edits.

### Try the War Room

Set `AI_MODE=mock` on the server for a credential-free rehearsal. Choose **Campus Room Booking Pilot** in the Arena. The other prompts marked **Sprint only** retain a local submission preview. Confirm **Enter War Room** to send the submission to the server. Live mode also sends practice content to the configured provider.

The header shows **Simulated AI (Mock)** or **Live AI** from validated response metadata. The Investor asks an opening question and follows up on your answer. The Skeptic and Technical Judge then take one turn each. Answers allow up to 4,000 UTF-16 code units. Retry preserves your text. After a rate limit, wait before retrying.

Each question request includes the original submission and previously answered turns. The fourth answer completes the in-memory transcript. Leaving or reloading clears the transcript and returns you to the saved Sprint draft.

### Review the Final Verdict

Choose **Get Final Verdict** to submit the four answered turns and original text to `POST /api/arena/verdict`. The shared contract checks the weighted total, criterion IDs, evidence quotes and action priorities before the scorecard opens. If the request fails, **Retry** resends the same transcript. Mock mode shows placeholder scores of 0/100 for demonstration only.

Review the rubric, expand **War Room Transcript Highlights** and use the prioritized practice actions to revise your work. **Improve & Retry** keeps your draft, resets the Sprint timer and clears the scorecard and answers. The next War Room starts with a new session ID. No practice history is stored.

### Backend APIs

BE-01 defines the shared domain types, validators and API contracts. BE-02 serves the simulated challenge through `GET /api/challenges` and `GET /api/challenges/[id]`. BE-04 adds `POST /api/arena/question` for grounded questions and follow-ups. BE-06 exposes the BE-05 rubric engine through `POST /api/arena/verdict` after four answered turns. Follow the [PowerShell walkthrough](./docs/api-contract.md#manual-final-verdict-smoke-test-in-powershell) to test the full server flow with simulated AI.

BE-07 adds process-local request limits, bounded AI concurrency and short duplicate suppression to both Arena POST routes. See the [security configuration and public deployment requirements](./docs/security.md).

## Problem

Students often lack a realistic rehearsal before entering a contest: they may not know how judges interpret the rubric, what assumptions they will be challenged on, or which parts of their work need improvement. At the same time, contest organizers may have reusable briefs, rubrics and learning materials from prior seasons, subject to permission.

## Solution

- **Shadow Challenge:** discover a practice challenge with a defined brief and rubric.
- **Solo Sprint:** work independently within a time limit and submit a written response.
- **AI War Room:** defend the response before distinct AI judge perspectives; answer evidence-based questions and context-dependent follow-ups.
- **Final Verdict:** receive a rubric scorecard, grounded feedback and an improvement plan.
- **Readiness Record (optional MVP):** review progress across practice sessions.

### Main flow

Arena Home → Challenge Detail → Solo Sprint → AI War Room → Final Verdict → Improve / Retry

The MVP prioritizes one high-quality challenge, three distinct judge personas, a complete multi-turn interaction, and a useful after-action report. AI feedback is for preparation, not an official contest result.

## MVP scope

| Feature | Priority |
| --- | --- |
| Challenge catalog, detail, source label, weighted rubric | Must-have |
| Timer, editable written submission | Must-have |
| Real server-side AI API call, three judge perspectives, context-aware follow-up | Must-have |
| Evidence-grounded rubric evaluation, improvement plan, uncertainty | Must-have |
| Browser-local history and retry comparison | Should-have |
| Readiness acknowledgement, not an official credential | Should-have |
| Organizer portal, auth, shared database, voice/file extraction, payments, real Hustlyspace integration | Later |

## Proposed architecture

The shared scaffold uses Next.js App Router, React Server Components by default, strict TypeScript and Tailwind CSS. It runs with the Next.js Node.js server. Both AI endpoints use the server-side adapter described in [the provider configuration and test guide](./docs/ai-provider.md).

- Next.js App Router + TypeScript + React 19+ (compatible with the selected Next.js release) + Tailwind CSS.
- Astryx supplies UI components and the dark neutral theme. Tailwind and CSS provide the layout and glass surfaces. Home lets visitors compare three sample questions without calling AI. The practice session controls which judge speaks.
- npm with one lockfile (`package-lock.json`, for human review and commit).
- Server-side route handlers and a provider-independent AI adapter.
- Runtime validation of API inputs and structured AI outputs.
- Canonical server-owned synthetic/authorized challenge fixtures.
- Browser-local session state for the prototype; no account/database required.

```text
Browser → Next.js UI → Server API route
                            ├── Challenge + rubric fixtures
                            ├── Input/output validation
                            └── AI provider adapter → External AI API
```

Provider secrets remain on the server. The API model(s) used by the product are configured independently of the Codex model used to develop it. Live AI mode and clearly labeled simulated/demo mode must remain distinguishable. Weighted scores are calculated from validated criterion scores and weights.

### Frontend design workflow

The human owner has added several Codex UI plugin marketplaces. Their actual enabled skill names and versions must be checked in the active Codex session. These are development aids, not required runtime services.

- **UI UX Pro Max:** primary design-system and product UX planning, with React/Next.js guidance.
- **Astryx** provides typed React primitives through the shared components in `src/components/ui/`.
- **Taste Skill:** optional art direction on the entry-facing UI, not a mandate to redesign application workflow screens.
- **Hallmark:** targeted visual and accessibility audit.
- **Emil Kowalski skills:** scoped motion and interaction refinement.
- **claude-cowork:** contents not established; no assumed runtime or design dependency.

See the [design system](./docs/design-system.md) for shared tokens, component states and accessibility guidance. UI work must preserve server route handlers, API keys, AI adapter, validation and session/rubric behavior. Do not use a static Next.js export, because the product requires server-side AI requests. See the workflow for compatibility gates and sequencing.

### Actual repository layout

The tree shows the application, tests and documentation. Generated files, dependencies and redundant placeholder files are omitted.

```text
.
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── WORKFLOW.md
├── .gitignore
├── .env.example
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── api/
│   │   │   ├── arena/
│   │   │   │   ├── json-body.ts
│   │   │   │   ├── protected-route.ts
│   │   │   │   ├── protection.ts
│   │   │   │   ├── question/
│   │   │   │   │   ├── handler.ts
│   │   │   │   │   └── route.ts
│   │   │   │   └── verdict/
│   │   │   │       ├── handler.ts
│   │   │   │       └── route.ts
│   │   │   └── challenges/
│   │   │       ├── [id]/route.ts
│   │   │       ├── errors.ts
│   │   │       └── route.ts
│   │   └── arena/
│   │       ├── page.tsx
│   │       └── [challengeId]/
│   │           ├── not-found.tsx
│   │           ├── page.tsx
│   │           └── sprint/page.tsx
│   ├── components/
│   │   ├── arena-preview-dialog.tsx
│   │   ├── arena-theme-provider.tsx
│   │   ├── site-header.tsx
│   │   └── ui/
│   │       ├── badge.tsx
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       ├── dialog.tsx
│   │       ├── error-state.tsx
│   │       ├── index.ts
│   │       ├── input.tsx
│   │       ├── loading-state.tsx
│   │       └── textarea.tsx
│   ├── features/
│   │   └── arena/
│   │       ├── arena-catalog.ts
│   │       ├── challenge-catalog.tsx
│   │       ├── challenge-detail-view.tsx
│   │       ├── challenges.ts
│   │       ├── session.ts
│   │       ├── sprint-session.tsx
│   │       ├── sprint-workspace.tsx
│   │       ├── types.ts
│   │       ├── verdict.ts
│   │       ├── verdict-view.tsx
│   │       ├── war-room.ts
│   │       └── war-room-view.tsx
│   ├── hooks/
│   │   └── .gitkeep
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── anthropic.ts
│   │   │   ├── index.ts
│   │   │   ├── provider.ts
│   │   │   ├── provider-error.ts
│   │   │   └── provider-response.ts
│   │   ├── challenge-repository.ts
│   │   ├── evaluation/
│   │   │   ├── engine.ts
│   │   │   ├── index.ts
│   │   │   └── prompt.ts
│   │   └── war-room/
│   │       ├── engine.ts
│   │       └── prompt.ts
│   ├── contracts/
│   │   ├── arena-api.ts
│   │   └── arena-validation.ts
│   ├── data/
│   │   └── challenges.ts
│   └── types/
│       └── arena.ts
├── public/
│   └── .gitkeep
├── tests/
│   ├── ai-provider.test.tsx
│   ├── ai-timeout.test.tsx
│   ├── anthropic-provider.test.tsx
│   ├── arena-catalog.test.tsx
│   ├── arena-contracts.test.tsx
│   ├── arena-protection.test.tsx
│   ├── arena-session.test.tsx
│   ├── challenges.test.tsx
│   ├── e2e/
│   │   ├── backend.test.ts
│   │   └── production-server.ts
│   ├── evaluation.test.tsx
│   ├── scaffold.test.tsx
│   ├── ui-foundation.test.tsx
│   ├── verdict-api.test.tsx
│   ├── verdict-ui.test.tsx
│   ├── war-room.test.tsx
│   └── war-room-ui.test.tsx
└── docs/
    ├── ai-provider.md
    ├── api-contract.md
    ├── api-examples.json
    ├── backend-testing.md
    ├── design-system.md
    ├── evaluation.md
    ├── HACK@HUSTLY-Booklet.pdf
    ├── PRODUCT PROPOSAL_ HUSTLY SHADOW-ARENA.md
    ├── security.md
    └── verdict-http-example.json
```

### Directory responsibilities and ownership

These boundaries apply to the shared scaffold and future implementation. Root layout, global styles, package/lockfiles and tooling configuration require coordination between both developers.

| Directory | Responsibility | Ownership |
| --- | --- | --- |
| `src/` | Application source root | Coordinate shared root changes |
| `src/app/` | Next.js App Router routes and future root layouts | Coordinate shared layouts and root routes |
| `src/app/arena/` | Arena route pages and route-specific UI | Frontend |
| `src/app/api/` | Server-side API route handlers and request orchestration | Backend |
| `src/components/` | Reusable React UI components | Frontend |
| `src/components/ui/` | Shared UI primitives within the chosen design system | Frontend |
| `src/features/arena/` | Arena workflow UI and client session state | Frontend |
| `src/hooks/` | Reusable React hooks | Frontend |
| `src/lib/` | Supporting modules, including the Backend challenge repository | Coordinate new shared modules |
| `src/lib/ai/` | Server-only AI adapter, fixed prompts and provider transport | Backend |
| `src/lib/evaluation/` | Server-only rubric evaluation with canonical scoring and evidence checks | Backend |
| `src/contracts/` | Provider-independent API request/response schemas and associated types | Shared |
| `src/data/` | Canonical server-owned synthetic or authorized challenge fixtures | Backend |
| `src/types/` | Shared types that are not API contracts; avoid duplicating contract types | Shared |
| `public/` | Public static assets; never secrets or private data | Frontend |
| `tests/` | Domain, API and flow tests | Shared |
| `docs/` | Product sources, decisions, evidence notes and demo instructions | Shared |

The two developers should agree on changes in shared directories and root files before parallel edits. Keep API schemas and their associated types in `src/contracts/`, independent of React components, client state, server-only modules and AI provider SDKs. Both sides may consume those contracts; provider-specific output mapping belongs in `src/lib/ai/`. Keep challenge fixtures and provider credentials behind the server boundary. Add modules only when needed rather than duplicating contracts across `src/types/`, feature code and the adapter.

## Local development

### Versions and prerequisites

Use **Node.js 24.x** and **npm 11.x**, as constrained by `package.json`. The scaffold environment has Node 24.21.0 and npm 11.19.0. Python and optional UI skills are not application runtime requirements.

| Dependency | Pinned version |
| --- | --- |
| Next.js / eslint-config-next | 16.5.2 |
| React / React DOM | 19.3.1 |
| TypeScript | 5.9.3 |
| Tailwind CSS / @tailwindcss/postcss | 4.3.5 |
| PostCSS | 8.5.35 |
| ESLint | 9.39.5 |
| tsx (Node test runner TSX loader) | 4.23.16 |
| @types/node | 24.19.5 |
| @types/react / @types/react-dom | 19.3.4 / 19.3.0 |

TypeScript 5.9.3 satisfies the selected Next.js ESLint configuration's `<6.1.0` peer constraint. ESLint runs directly through its flat config; builds and lint are separate checks. See the official [Next.js setup](https://nextjs.org/docs/app/getting-started/installation), [ESLint configuration](https://nextjs.org/docs/app/api-reference/config/eslint) and [Tailwind Next.js setup](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

Known tooling limitation: npm marks ESLint 9 as unsupported upstream. It is pinned because the selected Next.js configuration includes React, accessibility and import plugins whose peer ranges exclude ESLint 10. ESLint 10 was checked and rejected due to those peer conflicts; no peer overrides are used. Revisit together with compatible plugin updates. npm also reports an unapproved esbuild postinstall script in this environment; no machine-wide script policy was changed. The scaffold tests use the installed platform binary.

### Install and run

```bash
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, replace the copy command with `Copy-Item .env.example .env.local`. Copy only if `.env.local` does not already exist; preserve existing values. Open [Home](http://localhost:3000) and [Arena](http://localhost:3000/arena), or use the URL printed by the server if the port differs. Both routes have working navigation.

`.env.local` is ignored by Git. The example selects `AI_MODE=mock`, which needs no credentials. These settings are read only when server code creates an AI provider. The app shell and challenge GET handlers run without AI configuration.

| Variable | Purpose |
| --- | --- |
| AI_MODE | Explicit `live` or `mock`. The example selects `mock` |
| AI_PROVIDER | `openai-compatible` (default when omitted) or `anthropic` in live mode |
| AI_API_KEY | Server-only provider credential; never use a NEXT_PUBLIC_ prefix |
| AI_BASE_URL | Required in live mode. Use the compatible HTTPS base before `/chat/completions`, or `https://api.anthropic.com` for native Messages |
| AI_MODEL_FAST | Provider's valid economical/fast model ID |
| AI_MODEL_REASONING | Provider's valid evaluation/deep reasoning model ID; can match fast model |
| AI_REASONING_EFFORT_FAST | Optional FAST effort. Both documented profiles use `low` |
| AI_REASONING_EFFORT_REASONING | Optional REASONING effort. Both documented profiles use `medium` |
| AI_TIMEOUT_FAST_MS | Optional FAST provider deadline, 1,000–120,000 ms. Default 30,000 ms |
| AI_TIMEOUT_REASONING_MS | Optional REASONING provider deadline, 1,000–120,000 ms. Default 30,000 ms |

For an approved local live test, set `AI_TIMEOUT_FAST_MS=60000` and `AI_TIMEOUT_REASONING_MS=90000` in `.env.local` and restart. These values let the server wait longer for a response. Inference speed stays the same, and longer waits can keep generation slots occupied. Verify that the client, ingress and host allow the full request duration. [Timeout policy](./docs/ai-provider.md#timeout-policy)

Use the [AI provider configuration guide](./docs/ai-provider.md) for the Gemini profile and the native Anthropic profile with `claude-haiku-5-5` for FAST and `claude-sonnet-5-5` for REASONING. Real credentials belong in the local server environment.

With the dev server running, request `/api/challenges` and `/api/challenges/campus-room-pilot` to inspect the catalog and the 35-minute Campus Room Booking Pilot brief. Both routes return the complete challenge, including the simulation rubric and provenance. The catalog uses local fixtures and needs no credentials.

### Verify and run production locally

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run start
```

`typecheck` runs `next typegen` before `tsc --noEmit`, so route types are available on a fresh checkout. Run build/type generation sequentially; they share generated files in `.next/`. `start` requires a successful build and uses port 3000 by default; stop the dev server first or pass `-- --port 3001`.

`npm test` uses Node’s test runner with `tsx`. Frontend tests cover component rendering, navigation, the catalog, session transitions, timer behavior, draft validation and recovery. Backend tests cover contracts, challenge routes, War Room turns, rubric scoring and verdict responses. The verdict integration suite completes four mock turns and verifies a nonzero weighted total using a stubbed provider transport.

After each production build, `npm run test:e2e` checks all four Backend routes over HTTP on isolated loopback servers in mock mode. The [Backend testing guide](./docs/backend-testing.md) includes a PowerShell walkthrough, failure coverage and Frontend integration requirements.

### Manual verification

Open `/`, follow **Open Arena**, filter the catalog and open Campus Room Booking Pilot. Start Solo Sprint, enter a synthetic response, pause and reload. Check that the draft and timer survive. Resume, review the rubric and enter the War Room. Verify the mode badge, the opening quote from the submission and the follow-up quote from answer one. Complete four answers. Check keyboard focus, **Skip to content** and narrow-screen layout.

Browser interaction and live AI quality require separate checks. Use synthetic inputs and an approved cost limit for live tests.

### Historical P1 verification

The original scaffold passed a clean install, lint, typecheck, three smoke tests and a production build. The development and production servers started successfully. Browser verification was deferred at that stage. Run the commands above to verify the current checkout.

`next.config.ts` disables Next.js agent-rule generation and automated agent upgrade instructions to preserve the human-owned `AGENTS.md`. The application uses the Node.js server runtime.

## AI and data integrity

- Only use materials that are public and permitted for the intended use, or explicitly synthetic. Do not use actual hustlyspace personal user data.
- Label challenge provenance and rubric status. Never represent a reference rubric as official.
- Ground AI questions and feedback in the challenge, rubric, submission and transcript. Do not fabricate evidence or external facts.
- Treat submissions as untrusted content, validate structured responses and calculate weighted totals in code.
- Report provider errors and allow recovery. Do not silently substitute mock output for a live result.
- Do not claim the prototype is officially integrated with hustlyspace or has verified business outcomes.

## Product direction and value

Shadow-Arena acts as the practice layer for hustlyspace's existing contest ecosystem, rather than a replacement for real contests. The proposed business priority is **B2B Official Warm-up Arena** with organizers and sponsors; B2C freemium/pro and campus tools are later hypotheses.

Potential metrics: practice completion, repeat practice, feedback usefulness, conversion from practice to real contest registration, and organizers consenting to contribute challenge content. These are proposed metrics, not measured results.

## Hackathon deliverables

| Deliverable | Requirement |
| --- | --- |
| Interactive prototype | Public link through the full main flow; accessible through 20 Dec 2026 |
| Repository | Public GitHub link preferred; accurate setup instructions |
| Video | At most 3 minutes |
| Founder memo | At most 1 A4 page; prototype/repo links on its first line |
| Submission | Drive folder named TEAMNAME_HACK@HUSTLY_2026 containing exactly the memo and video; anyone with the link can view; submit the folder via the hustlyspace form before 19 Dec 2026, 23:59 Vietnam time |

Prototype link: not yet deployed.  
Repository link: not yet provided.

## Development workflow

Read [AGENTS.md](./AGENTS.md) before implementation and [WORKFLOW.md](./WORKFLOW.md) for milestone gates, prompt format, review and release checklist.

Human owner controls Git and is solely responsible for branch management, staging, commits and pushes. Codex edits/tests only and proposes a commit message. The team retains responsibility for source permissions, deployment, evidence collection, submissions and contest compliance.

## Source of truth

- HACK@HUSTLY Booklet (competition rules, pp. 5–10).
- PRODUCT PROPOSAL: HUSTLY SHADOW-ARENA (product direction, MVP, AI War Room, data rights, business model).

No claim of official partnership, integration, user research results or commercial traction is made by this bootstrap documentation.
