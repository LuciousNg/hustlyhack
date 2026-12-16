# HUSTLY SHADOW-ARENA

**AI War Room — Nơi bạn được thử thách trước khi bị thử thách thật.**

> Don't just compete. Train, challenge, and prove yourself.

HUSTLY SHADOW-ARENA is an ENHANCE product proposal for HACK@HUSTLY 2026. It turns appropriately licensed past contest materials and explicitly labeled simulated challenges into structured practice sessions for students preparing for competitions.

**Status:** Directory-only bootstrap / planned prototype. The directory structure and documentation exist; Next.js has not been initialized, and no application, API integration or deployment is implemented. This README describes the intended MVP.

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

The technical baseline is subject to confirmation in the implementation task.

- Next.js App Router + TypeScript + React 19+ (compatible with the selected Next.js release) + Tailwind CSS.
- Astryx is the preferred component-library candidate, conditional on a small integration gate; accessible React + Tailwind is the fallback without changing the backend.
- npm with one committed lockfile.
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

The current checkout is `hustlyhack/`; the tree below starts at that repository root (Git internals omitted). Empty leaf directories contain empty `.gitkeep` placeholders so Git can track them. `docs/` already contains project source documents and needs no placeholder.

```text
.
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── WORKFLOW.md
├── .gitignore
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── .gitkeep
│   │   └── arena/
│   │       └── .gitkeep
│   ├── components/
│   │   └── ui/
│   │       └── .gitkeep
│   ├── features/
│   │   └── arena/
│   │       └── .gitkeep
│   ├── hooks/
│   │   └── .gitkeep
│   ├── lib/
│   │   └── ai/
│   │       └── .gitkeep
│   ├── contracts/
│   │   └── .gitkeep
│   ├── data/
│   │   └── .gitkeep
│   └── types/
│       └── .gitkeep
├── public/
│   └── .gitkeep
├── tests/
│   └── .gitkeep
└── docs/
    ├── HACK@HUSTLY-Booklet.pdf
    └── PRODUCT PROPOSAL_ HUSTLY SHADOW-ARENA.md
```

### Directory responsibilities and ownership

These are intended responsibilities for future implementation; the placeholders contain no working code.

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
| `src/lib/` | Supporting modules; currently only the AI boundary is reserved | Coordinate additions outside `ai/` |
| `src/lib/ai/` | Server-only AI adapter, fixed prompts and provider transport | Backend |
| `src/contracts/` | Provider-independent API request/response schemas and associated types | Shared |
| `src/data/` | Canonical server-owned synthetic or authorized challenge fixtures | Backend |
| `src/types/` | Shared types that are not API contracts; avoid duplicating contract types | Shared |
| `public/` | Public static assets; never secrets or private data | Frontend |
| `tests/` | Domain, API and flow tests | Shared |
| `docs/` | Product sources, decisions, evidence notes and demo instructions | Shared |

The two developers should agree on changes in shared directories and root files before parallel edits. Keep API schemas and their associated types in `src/contracts/`, independent of React components, client state, server-only modules and AI provider SDKs. Both sides may consume those contracts; provider-specific output mapping belongs in `src/lib/ai/`. Keep challenge fixtures and provider credentials behind the server boundary. Add modules only when needed rather than duplicating contracts across `src/types/`, feature code and the adapter.

## Local development

There is currently no `package.json`, lockfile, application configuration or `.env.example`. The repository cannot yet run an application; creating those files is deferred to an explicitly authorized scaffold task.

The commands below are the **target setup after scaffolding**, not yet verified against an implemented repository. The scaffold task must create the package scripts, pin/document the supported Node version and update this section with tested commands.

Prerequisites: a supported Node.js version for the selected Next.js release, npm, Git. Live mode additionally requires credentials for the selected external AI provider. Optional development skills may have separate prerequisites (e.g. browser or local runtime); check their installed instructions without forcing new app dependencies or machine-wide changes.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, replace the copy command with `Copy-Item .env.example .env.local`. Open the development URL printed by the server (typically http://localhost:3000).

Configure `.env.local` with the variables documented in the generated `.env.example`. Proposed contract:

| Variable | Purpose |
| --- | --- |
| AI_API_KEY | Server-only provider credential; never use a NEXT_PUBLIC_ prefix |
| AI_BASE_URL | Optional provider endpoint if the selected API supports configuration |
| AI_MODEL_FAST | Provider's valid economical/fast model ID |
| AI_MODEL_REASONING | Provider's valid evaluation/deep reasoning model ID; can match fast model |
| AI_MODE | Explicit live or mock mode; mock is visibly labeled |

Model IDs and endpoint must be verified with the provider. Do not put actual credentials in this README, .env.example, Git, frontend code or screenshots.

Planned verification commands (scaffolding must make these scripts available, or document actual equivalents):

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Automated tests default to mock provider calls. Conduct live smoke tests separately with synthetic inputs and controlled cost. Public deployment must protect API spend and rate limits.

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
