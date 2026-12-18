# HUSTLY SHADOW-ARENA

**AI War Room — Nơi bạn được thử thách trước khi bị thử thách thật.**

> Don't just compete. Train, challenge, and prove yourself!

HUSTLY SHADOW-ARENA is an ENHANCE product proposal for HACK@HUSTLY 2026. It turns appropriately licensed past contest materials and explicitly labeled simulated challenges into structured practice sessions for students preparing for competitions.

**Status:** The home (`/`) and Arena entry (`/arena`) provide navigation and an empty state. The server provides the challenge catalog, War Room questions and Final Verdict API. The Arena UI workflow is pending.

BE-01 defines the shared domain types, validators and API contracts. BE-02 serves the simulated challenge through `GET /api/challenges` and `GET /api/challenges/[id]`. BE-04 adds `POST /api/arena/question` for grounded questions and follow-ups. BE-06 exposes the BE-05 rubric engine through `POST /api/arena/verdict` after four answered turns. Follow the [PowerShell walkthrough](./docs/api-contract.md#manual-final-verdict-smoke-test-in-powershell) to test the full server flow with simulated AI.

BE-07 adds process-local request limits, bounded AI concurrency and short duplicate suppression to both Arena POST routes. See the [security configuration and public deployment requirements](./docs/security.md).

**Backend readiness:** the local production server supports mock integration and has completed controlled live War Room and Final Verdict benchmarks. Hosted private access and public deployment require verification on the intended host. Final Verdict is AI-assisted practice feedback and may omit relevant transcript evidence. Official contest results come from the organizers. [Frontend handoff](./docs/backend-handoff.md) · [Deployment readiness](./docs/deployment.md)

Vercel is the selected host. Both Arena POSTs declare a 120-second Node.js Function duration. Use a protected mock Preview for hosted verification. Hosted live requires the shared Redis REST admission and provider attempt budgets. Public live remains blocked pending real-store, WAF and provider quota verification. [Vercel deployment guide](./docs/vercel-deployment.md)

The proposed Hustlyspace integration uses an anonymous deep link to Arena and a return link to the public competition page. Shared helpers validate the navigation metadata and select from the existing challenge catalog. Frontend wiring and host approval remain pending. [Hustlyspace integration contract](./docs/hustlyspace-integration.md)

## Product highlights

- A four-turn AI War Room tests a proposal through Investor, Skeptic and Technical Judge perspectives. Follow-up uses the participant's answer as evidence.
- Final Verdict links rubric feedback and improvement actions to quoted evidence with verified UTF-16 offsets. The app computes the weighted total from the canonical rubric.
- The Gemini Native adapter supports explicit mock and live modes. Shared budgets count each outbound provider call, including retries, while local controls bound concurrency and duplicate requests.

See the [product strengths and supporting evidence](./docs/product-strengths.md) for HACK@HUSTLY rubric alignment, local benchmark history and the limits of the current MVP.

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
- Astryx is the preferred component-library candidate, conditional on a small integration gate; accessible React + Tailwind is the fallback without changing the backend.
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
- **Astryx:** candidate typed React UI components and theming; use only after a compatible Next.js integration, hydration, accessibility and build check. Use shipped CSS and Tailwind layout styling.
- **Taste Skill:** optional art direction on the entry-facing UI, not a mandate to redesign application workflow screens.
- **Hallmark:** targeted visual and accessibility audit.
- **Emil Kowalski skills:** scoped motion and interaction refinement.
- **claude-cowork:** contents not established; no assumed runtime or design dependency.

The design system is documented during frontend setup. UI work must preserve server route handlers, API keys, AI adapter, validation and session/rubric behavior. Do not use a static Next.js export, because the product requires server-side AI requests. See the workflow for compatibility gates and sequencing.

### Actual repository layout

The current checkout is `hustlyhack/`. Git internals, installed `node_modules/`, generated `.next/`, `next-env.d.ts` and TypeScript build caches are omitted below. `.gitkeep` files retain directories without trackable content. `src/app/arena/.gitkeep` is also retained because BE-01.1 excludes changes to Frontend-owned directories.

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
│   │   │   ├── challenges/
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── errors.ts
│   │   │   │   └── route.ts
│   │   │   └── health/route.ts
│   │   └── arena/
│   │       ├── .gitkeep
│   │       └── page.tsx
│   ├── components/
│   │   ├── site-header.tsx
│   │   └── ui/
│   │       └── .gitkeep
│   ├── features/
│   │   └── arena/
│   │       └── .gitkeep
│   ├── hooks/
│   │   └── .gitkeep
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── anthropic.ts
│   │   │   ├── evidence-resolution.ts
│   │   │   ├── gemini.ts
│   │   │   ├── index.ts
│   │   │   ├── output-diagnostics.ts
│   │   │   ├── output-schema.ts
│   │   │   ├── provider.ts
│   │   │   ├── provider-error.ts
│   │   │   ├── provider-response.ts
│   │   │   ├── retry-policy.ts
│   │   │   └── shared-protection.ts
│   │   ├── challenge-repository.ts
│   │   ├── evaluation/
│   │   │   ├── engine.ts
│   │   │   ├── index.ts
│   │   │   └── prompt.ts
│   │   ├── hustlyspace-integration.ts
│   │   └── war-room/
│   │       ├── engine.ts
│   │       └── prompt.ts
│   ├── contracts/
│   │   ├── arena-api.ts
│   │   ├── arena-validation.ts
│   │   └── hustlyspace-integration.ts
│   ├── data/
│   │   └── challenges.ts
│   └── types/
│       └── arena.ts
├── public/
│   └── .gitkeep
├── tests/
│   ├── ai-output-diagnostics.test.tsx
│   ├── ai-provider.test.tsx
│   ├── ai-retry.test.tsx
│   ├── ai-shared-protection.test.tsx
│   ├── ai-timeout.test.tsx
│   ├── anthropic-provider.test.tsx
│   ├── arena-contracts.test.tsx
│   ├── arena-protection.test.tsx
│   ├── challenges.test.tsx
│   ├── e2e/
│   │   ├── backend.test.ts
│   │   └── production-server.ts
│   ├── evaluation.test.tsx
│   ├── evidence-resolution.test.tsx
│   ├── gemini-provider.test.tsx
│   ├── hustlyspace-integration.test.tsx
│   ├── scaffold.test.tsx
│   ├── verdict-api.test.tsx
│   └── war-room.test.tsx
└── docs/
    ├── ai-provider.md
    ├── api-contract.md
    ├── api-examples.json
    ├── backend-handoff.md
    ├── backend-testing.md
    ├── deployment.md
    ├── evaluation.md
    ├── HACK@HUSTLY-Booklet.pdf
    ├── hustlyspace-integration.md
    ├── product-strengths.md
    ├── PRODUCT PROPOSAL_ HUSTLY SHADOW-ARENA.md
    ├── security.md
    ├── vercel-deployment.md
    └── verdict-http-example.json
```

### Directory responsibilities and ownership

These boundaries apply to the shared scaffold and future implementation. Root layout, global styles, package/lockfiles and tooling configuration require coordination between both developers. Reserved directories still contain placeholders only.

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

On Windows PowerShell(or Terminal), replace the copy command with `Copy-Item .env.example .env.local`. Copy only if `.env.local` does not already exist; preserve existing values. Open [Home](http://localhost:3000) and [Arena](http://localhost:3000/arena), or use the URL printed by the server if the port differs. Both routes have working navigation.

`.env.local` is ignored by Git. The example selects `AI_MODE=mock`, which needs no credentials. These settings are read only when server code creates an AI provider. The app shell and challenge GET handlers run without AI configuration.

| Variable | Purpose |
| --- | --- |
| AI_MODE | Explicit `live` or `mock`. The example selects `mock` |
| AI_PROVIDER | `openai-compatible` (default when omitted), `anthropic`, or `gemini-native` in live mode |
| AI_API_KEY | Server-only provider credential; never use a NEXT_PUBLIC_ prefix |
| AI_BASE_URL | Required in live mode. See the provider profile for the HTTPS origin and version path |
| AI_GEMINI_AUTH_MODE | Required for native Gemini. `google-api-key` sends `x-goog-api-key` to Google. `xah-bearer` sends an XAH bearer token to XAH |
| AI_MODEL_FAST | Provider's valid economical/fast model ID |
| AI_MODEL_REASONING | Provider's valid evaluation/deep reasoning model ID; can match fast model |
| AI_REASONING_EFFORT_FAST | Optional FAST effort. `minimal` is available for supported pinned Gemini models |
| AI_REASONING_EFFORT_REASONING | Optional REASONING effort. Supported levels depend on the provider and model |
| AI_TIMEOUT_FAST_MS | Optional FAST provider deadline, 1,000–120,000 ms. Default 30,000 ms |
| AI_TIMEOUT_REASONING_MS | Optional REASONING provider deadline, 1,000–120,000 ms. Default 30,000 ms |
| AI_MAX_RETRIES | Default `0`. Set `1` to permit one retry after a direct Google Gemini Native HTTP 503 |

Both attempts and the backoff share the original provider deadline. The retry spends an additional unit from the process-local `AI_MAX_GENERATIONS_PER_HOUR` allowance and may incur additional provider charges. Invalid JSON, validation failures and invalid evidence are returned as errors. The provider may still be unavailable after a retry. [Retry policy](./docs/ai-provider.md#retry-policy)

For an approved local live test, set `AI_TIMEOUT_FAST_MS=60000` and `AI_TIMEOUT_REASONING_MS=90000` in `.env.local` and restart. These values let the server wait longer for a response. Inference speed stays the same, and longer waits can keep generation slots occupied. Verify that the client, ingress and host allow the full request duration. [Timeout policy](./docs/ai-provider.md#timeout-policy)

The provider guide includes Google Gemini Native, XAH Gemini Native, OpenAI-compatible, Anthropic Native, and mock profiles. Native Gemini sends a JSON schema for question and verdict drafts. Both drafts still pass the existing domain validators. The native integration has mocked transport coverage. Gateway model availability and live operation still require an approved smoke test. [AI provider configuration guide](./docs/ai-provider.md)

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

`npm test` uses Node's test runner with `tsx`. Shell smoke tests render through React DOM Server. Backend tests cover contracts, challenge routes, War Room turns, rubric scoring and verdict responses. The verdict integration suite completes four mock turns and separately verifies a nonzero weighted total using a stubbed provider transport. Live evaluation quality requires a separate smoke test with synthetic inputs and controlled cost.

After each production build, `npm run test:e2e` checks the four product API routes and health over HTTP on isolated loopback servers in mock mode. For a manual local production check, set `AI_MODE=mock`, run `npm run build` and `npm run start -- --hostname 127.0.0.1`, then request `GET /api/health`. It returns `{"status":"ok"}` when the app serves requests. Model availability is checked separately in an approved live run. [Backend testing guide](./docs/backend-testing.md)

For hosted demos, require access control at the hosting or ingress boundary and restrict direct origin access. Shared Redis counters cap Arena admissions and provider attempts across instances. Concurrency, duplicate suppression and the additional local budget remain process-local. Verify the shared store, trusted ingress limits and provider quotas before enabling hosted live traffic. [Deployment readiness](./docs/deployment.md)

Manual check: open `/`, follow **Open Arena**, verify the empty state, follow **Return home**, and repeat through header links. Tab from the top to verify **Skip to content** and visible link focus. Check a narrow viewport for wrapping and overflow. Public deployment and provider spend controls remain later work.

P1 verification: dependency installation (including clean `npm ci`), lint, typecheck, all three smoke tests and production build passed. Development and production servers started successfully. Browser access to the local origin was declined in the agent environment, so rendered navigation, responsive appearance and HTTP route responses remain for human verification. Build output confirms both routes are generated; this does not substitute for a live browser check.

### P1 tooling scope

`next.config.ts` disables Next.js agent-rule generation and automated agent upgrade instructions to preserve the human-owned `AGENTS.md`. It does not configure static export or change the server runtime.

Used `ui-ux-pro-max:ui-ux-pro-max` 2.15.0 for targeted Next.js routing/server-component guidance. Its Python search and React/Next.js/Tailwind data are available. `taste-skill:design-taste-frontend` 2.5.1 and the `figma:*` skills from claude-cowork's Figma plugin 2.2.127 are listed in this Codex session but were not used for the scaffold. Astryx (`astryx`, plugin 0.1.0), Hallmark (`hallmark`, 2.0.0) and Emil (`emil`, 1.0.0) were found in the local Claude plugin inventory during P0A, but are absent from the active Codex skill list. No skills or component libraries were installed or modified. The full design system and Astryx compatibility gate remain P1B work.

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
