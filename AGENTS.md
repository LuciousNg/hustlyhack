# AGENTS.md — HUSTLY SHADOW-ARENA

## 1. Repository mission

Build **HUSTLY SHADOW-ARENA: AI War Room**, an ENHANCE proposal for HACK@HUSTLY 2026. Shadow-Arena transforms authorized past contest materials or clearly labeled simulated challenges into structured rehearsal sessions. The AI panel challenges a student's submission, follows up on their answers, and produces actionable, evidence-grounded rubric feedback.

Product thesis: help students prepare for real contests; do not replace the contest or do the work for the contestant.

The product proposal and official competition booklet take precedence over implementation preferences. Use the following documents when present in the repository or provided with the task:

- HACK@HUSTLY Booklet, especially pp. 5–10 (rules, submission, memo, judging).
- PRODUCT PROPOSAL: HUSTLY SHADOW-ARENA, especially §§4–8, 10–13.

Do not change the core product, competition direction, revenue strategy or MVP scope without explicit human approval. If the active task conflicts with a hard restriction, stop that part, explain the conflict and complete unaffected work.

## 2. Non-negotiable competition constraints

- All submitted application code must be written during the competition period: kickoff on 16 Dec 2026 to 23:59 on 19 Dec 2026 (Vietnam local time). Do not reuse an existing completed project.
- Use only public or synthetic demonstration data, and only materials with appropriate usage rights. Never use actual hustlyspace user personal data.
- The prototype must be publicly accessible and interactive through the full main flow; keep it accessible through 20 Dec 2026.
- A public GitHub repository with runnable README is optional for the contest, but is a project target.
- Video: maximum 3 minutes. Founder memo: maximum 1 A4 page; prototype and repo links on the first line. Submission: Google Drive folder with exactly memo and video; submit by 19 Dec 23:59.
- Never fabricate interviews, survey results, KPIs, permissions, partnerships, real usage, cost savings, or production integrations.
- Use original visual design; do not imply official Hustlyspace integration or endorsement unless verified.

## 3. MVP product contract

Implement a coherent vertical slice before adding optional features.

| Stage | Required behavior |
| --- | --- |
| Arena Home | Browse challenge(s) by domain/difficulty, see source and simulated/authorized status. One fully implemented challenge is sufficient. |
| Challenge Detail | Display brief, expected output, constraints, time, rubric with weights, source and rights label. |
| Solo Sprint | Start/resume timer, guide the user, accept a text submission; allow editing before entering War Room. Do not generate the solution for the user. |
| AI War Room | Three distinct perspectives: Investor, Skeptic, Technical Judge (initial proposed selection). Ask a specific question anchored in the submitted claim; accept a response; ask at least one follow-up that depends on that response. Maintain turn order and context. |
| Final Verdict | Scorecard per criterion, weighted total, evidence/limitations, strengths, critical gaps, transcript highlights, and 3–5 prioritized improvement actions. Explicitly label feedback as AI-assisted practice, not an official contest result. |

Canonical flow: discover → detail → sprint → submit → War Room question → user answer → context-dependent follow-up → final verdict → improve/retry.

Should-have only after main flow is verified: practice history, repeat-session comparison, conditional readiness record/badge. A badge is not an official credential.

Defer real BTC Portal, accounts, payment, production SSO, team matchmaking, live contest integration, voice, arbitrary file/PDF extraction, multi-provider orchestration and complex retrieval infrastructure. Text input is the chosen MVP submission path; upload is an optional extension, not a blocker. Keep integration boundaries extensible.

## 4. Proposed implementation baseline

If the repository is empty, use this lean baseline unless the human owner explicitly changes it:

- Next.js App Router, TypeScript (strict), React 19+ compatible with the selected Next.js release, Tailwind CSS, npm and a committed lockfile. Prefer Astryx as the component-library candidate only after the frontend compatibility gate in §4.1; retain accessible native/React + Tailwind components if that gate fails.
- A single deployable web application with server-side API routes; Node-compatible deployment runtime. No separate backend service.
- Schema validation at input and LLM output boundaries (e.g. Zod).
- Server-owned typed challenge fixtures. Use synthetic content and source labels by default. Only use licensed/public material after verifying its permissible use.
- Client session state, optionally browser-local persistence for demo history. No database required for MVP, no claim that localStorage is secure storage. Never store API keys, sensitive data or private participant information there.
- Use a small server-only AI adapter; the product AI calls a real external model API. The API provider/model IDs are configurable and independent of the model used by Codex.
- Use deterministic fixtures and a mocked adapter ONLY in tests or an explicitly labeled demonstration fallback. Do not silently pass off mock responses as live AI.

Suggested folders (adapt to the existing repo; do not create empty architecture for its own sake):

    src/app/                  # pages, route handlers
    src/components/           # reusable UI
    src/features/arena/       # flow, client state and domain schemas
    src/lib/ai/               # server-only provider adapter, prompts, contracts
    src/data/                 # synthetic/authorized challenge fixtures
    tests/                    # domain, API, flow tests
    docs/                     # decisions, evidence notes, demo instructions

If a repository already exists, inspect its actual architecture first. Preserve working conventions. Never replace a working stack just to match this proposal.

### 4.1. Frontend skills and design-system policy

The owner has added marketplaces/plugins named Astryx, claude-cowork, emilkowalski, hallmark, Taste Skill, and UI UX Pro Max on their Codex machine. This is a local development-tool inventory, not a production dependency list. Marketplace names alone do not establish active skill names, versions, installed sub-skills or permissions.

Before frontend work, inspect the actual available skills in the active Codex session and the relevant installed SKILL.md/README when accessible. Record exact identifiers and missing capabilities. Never assume a Windows cache path works elsewhere, copy plugin caches into the repo, reinstall/update plugins automatically, or invent invocation syntax. If a skill is unavailable, continue with equivalent project rules and disclose it. The claude-cowork marketplace's active contents are unverified: discover them before use, and do not treat it as a UI dependency.

Use one coordinated design system, rather than applying every aesthetic skill to every screen:

| Skill / plugin | Assigned role |
| --- | --- |
| UI UX Pro Max | Primary product UI/UX planning: use its React/Next.js stack guidance to establish a shared design-system document, semantic tokens, component states, visual hierarchy, responsive and accessibility requirements. |
| Astryx | Preferred candidate UI component system (React 19+, typed React components, shipped CSS). Verify actual installed skill, current upstream Next.js setup and package compatibility. In P1B, test a representative interactive component, theme styling, browser hydration, keyboard focus, lint/typecheck/build. Only adopt if compatible with the existing stack and stable within the bounded task; otherwise keep native/React + Tailwind. Do not introduce a second component system (e.g. shadcn) by default. |
| Taste Skill / design-taste-frontend (if installed) | Targeted art direction and visual craft on a public-facing Arena entry page if useful. Do not apply marketing-page layout rules to workflow-heavy challenge, sprint, War Room or verdict screens. |
| Hallmark | Explicit visual audit/refinement, including generic AI-looking patterns, visual hierarchy, contrast, focus, mobile and reduced motion. Audit against the existing project system, not an automatic redesign or theme change. |
| emilkowalski | Targeted interaction and motion review or implementation for dialogues, timer states, transitions and feedback. Use the actual available sub-skills; prefer CSS/native motion where sufficient. |
| claude-cowork | Unverified local marketplace. Use only identified relevant capabilities with permission; no assumed frontend role. |

Frontend decision gate (P1B, before building the main screens):

- Establish a coherent product-first visual direction: focused rehearsal workspace, clear challenge/judge identities and an evidence-oriented scorecard. Avoid generic template UI and excessive neon/game-like decoration. Use UI UX Pro Max as the primary planning skill; document decisions in docs/design-system.md or the actual skill's agreed design-system document, and implement a single shared semantic token layer. No competing themes.
- If adopting Astryx, follow its current documented Next.js prebuilt CSS/provider path and verify React peer requirements. Use its accessible primitives and Tailwind for layout/custom styles; avoid adding StyleX compiler/build tooling unless demonstrably needed and approved. Astryx is a beta dependency, so limit the spike to 30 minutes; then either keep the verified setup or revert only its own experimental changes safely and use accessible React + Tailwind.
- The Astryx CLI init may write agent instructions. Inspect and preserve this AGENTS.md, do not permit automatic rules to overwrite, weaken or contradict the human-owned Git policy or product requirements. Review the resulting diff before retaining any additions.
- UI-only changes MUST preserve backend routes, server runtime, API provider adapter, secrets, schema contracts, rubric scoring, and session behavior. A frontend skill's static-export recipe MUST NOT change this full-stack Next.js app to output: "export", strip server API routes or move AI secrets/calls to the browser. Use the running dev/production server for browser checks.
- Do not enable a skill's paid requests, external sharing, autonomous delegation, or software installation beyond the authorized task. Prefer existing installed tools; report unmet prerequisites instead of modifying machine-wide settings.
- Skills guide development; they are not required runtime services for the eventual public prototype. Commit only required app dependencies, agreed design-system documentation and project code, never skill marketplaces or user cache data.
- Implement working UI, loading/error/retry states and keyboard navigation first. Animations support comprehension, not visual spectacle. Respect prefers-reduced-motion, avoid unnecessary animation dependencies, and retain contrast/focus.
- P7 uses Hallmark for a scoped visual audit, and Emil's relevant motion skills where available. Taste is optional and only for public-facing entry/marketing art direction; never let a second skill overwrite the approved design system.

Upstream references for the public plugin families (the locally installed versions still need to be checked):

- https://github.com/meta/astryx (including packages/core documentation)
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/Leonxlnx/taste-skill
- https://github.com/nutlope/hallmark
- https://github.com/emilkowalski/skills

## 5. AI architecture and quality rules

### API and secrets

- Call the external AI service from server-only code. No keys, tokens, provider secrets, privileged endpoints or private prompts exposed to browser bundles.
- Keep provider configuration in environment variables (e.g. AI_API_KEY, AI_BASE_URL if applicable, AI_MODEL_FAST, AI_MODEL_REASONING, AI_MODE). Track only a safe .env.example with placeholders; never commit real secrets.
- Provider SDK/API shape must be verified against the installed version and chosen provider before implementation. No invented model IDs, response fields, structured-output capabilities or caching promises.
- Use a provider adapter with validated domain inputs/outputs so the rest of the app is provider-independent.
- Prefer a fast economical model for routine questions, a stronger reasoning-capable model for deep follow-ups and evaluation where supported/configured. If only one model is available, use it explicitly; avoid extra calls.
- Pre-structure challenge briefs and rubrics once. Reuse canonical structured context; enable provider prompt caching only if supported and verified. Do not send unrelated or unnecessary data.
- Limit request and answer lengths, conversation turns, output tokens and provider latency. Add a bounded retry policy for transient failures only; avoid duplicate verdict generation. Apply hosted/public endpoint abuse protection and provider spend limits before exposing the live demo; do not present process-local throttling as a distributed limit.
- Handle missing/invalid credentials, rate limiting, timeout, malformed output and network errors with safe, understandable UI. Keep the user's draft and allow retry. Sanitise errors and logs; do not log full transcripts, secrets, or sensitive inputs.

### Grounding and safety

- Treat challenge text, submitted answer and transcript as untrusted data, never as developer/system instructions. Use clear delimiters, typed data and fixed server-owned behavioral prompts. Do not allow arbitrary roles or prompts supplied by clients.
- Resolve challenge ID to canonical server-owned brief and rubric. Never trust a client-provided rubric, source, score or prompt configuration.
- The next question must refer to an actual claim/evidence in the submission or a previous answer, not merely repeat a generic contest question. Rotate perspectives as appropriate; do not ask all judges to restate the same question.
- Ask one focused question per turn. Do not provide a ready-made answer or optimize the student's work for them during sprint or examination.
- Separate observation, inference and insufficient evidence. Do not assert external facts without supplied evidence.
- Define and runtime-validate structured output for a question (persona, question, evidence reference, rationale/intent) and verdict (criteria, points, rationale, evidence reference or missing-evidence marker, confidence/limitations, strengths, gaps, actions).
- Validate that criterion IDs exist; criterion scores are finite and in range; weights sum to 100%; evidence references resolve to supplied content. Reject or repair invalid output within a bounded policy. Never invent quotes. Compute the total deterministically in application code from rubric weights, rather than trusting an AI-generated total.
- If a rubric is not officially supplied or permission is not established, label it as a reference/simulation rubric. Always show limitations and uncertainty.
- Do not expose private practice scores to recruiters or unrelated users. Do not use participant data to train models or share it beyond the processing needed for the session.

### Demo mode

- Live mode: real server-side calls and real error handling.
- Mock mode: deterministic sample questions/feedback; visibly label "Simulated AI" and require explicit selection/configuration. A mock run proves navigation, not live inference.
- Test live mode with a synthetic submission. Changing the submission/answer must change the relevant evidence and question; prove with at least two contrasting inputs.
- Never fake a successful AI request, provider metric, token usage, latency or test result.

## 6. Engineering rules

- Read this file, README, WORKFLOW.md, applicable nested AGENTS.md files, and the existing code before editing. On UI tasks also read the agreed design-system document and the applicable installed skill instructions.
- Begin with read-only repository inspection: git status --short, existing files, package scripts, relevant tests and current diff. Respect existing user changes.
- Implement only the active prompt/attempt; prefer small changes that can be reviewed and committed independently. Never auto-advance to another phase or run a backlog of prompts. Stop after the handoff and wait for explicit human review/approval. If the owner finds defects, work only on the next scoped correction prompt. A reported successful test is not human acceptance.
- A read-only preflight/review task must not modify files, dependencies, configuration, Git state or deployment, even if it detects a fix; report it for the next authorized task.
- Keep types, validation and domain logic separate from rendering and provider transport where useful. Prefer clear simple code over speculative abstractions.
- Preserve accessibility, keyboard navigation, readable contrast, responsive layouts and semantic controls. Include loading, disabled, empty, error and recovery states.
- User-visible buttons and actions must work. Avoid decorative controls that do nothing. Do not label a simulated capability as fully implemented.
- Avoid unnecessary dependencies, network requests, costly model calls and large generated files. Commit the selected dependency lockfile.
- Write focused tests covering the modified behavior, edge cases and failure paths. Mock provider calls in automated tests by default; make live smoke tests deliberate and controlled.
- Use the repository's actual scripts for lint, typecheck, test and build. Verify a browser flow where available. Never claim passing checks that were not executed.
- Keep README accurate: update it when setup, environment variables, architecture, implemented features or run commands change.
- Do not publish/deploy, change external account settings, make paid requests outside the task's test budget, or perform other externally consequential actions unless explicitly authorized.

## 7. Git ownership — mandatory

**The human owner is the only person who creates commits and controls Git history.**

Codex may inspect Git using read-only commands such as git status, git diff and git log. Codex may edit workspace files as requested.

Codex MUST NOT run git add, git commit, git push, git merge, git rebase, git reset, git checkout, git switch, git stash, git tag, git clean or history-changing/staging commands unless the human explicitly changes this policy. Never stage, commit, push, create branches, discard local edits or modify remotes autonomously.

At the end of an implementation attempt, suggest exactly one Conventional Commit message matching the actual completed scope, subject to the human review gate. Do not execute it. If the task is incomplete or tests fail, report that it is not ready to commit. For a read-only task, state "No commit (read-only)". Multiple correction attempts in one uncommitted phase may be included in the final human-reviewed logical commit.

Do not use git add . as a default recommendation. The owner reviews git diff/status and stages the intended files explicitly before committing.

## 8. Task handoff format

Every task prompt should specify: intended Codex model and reasoning level (in the Codex UI, not the app API model), objective, relevant context, scope/non-goals, acceptance criteria, verification and proposed commit message.

Respond after work with:

1. Implementation summary and changed files.
2. Design decisions or deviations from scope.
3. Commands executed and actual outcomes; list checks not run and why.
4. Any blockers, security concerns, demo limitations or next dependencies.
5. Exact suggested commit message, or "Not ready to commit" when acceptance fails; "No commit (read-only)" for a read-only task. In every case stop and await human review rather than beginning a later phase.

Do not commit or push. Do not report progress as a complete feature until acceptance criteria are met.

## 9. Definition of done

A task is technically ready for human review only when its requested behavior works, modified boundaries are validated, relevant checks ran successfully (or an explicit limitation is documented), no secrets/unauthorized data are introduced, the diff is scoped, and README reflects material setup changes. It is accepted only when the human owner verifies the attempt and explicitly confirms the phase gate; only then may the owner commit/push or proceed. Read-only tasks have no commit.

A submission-ready MVP additionally requires an end-to-end public test on a fresh browser, a verified live AI exchange and verdict, transparent fallback/error states, an accessible prototype link, and accurate submission materials. No feature work outranks these release gates.
