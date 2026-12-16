# WORKFLOW.md — HACK@HUSTLY 2026

## 1. Decision and division of responsibility

**Product:** HUSTLY SHADOW-ARENA / AI War Room — ENHANCE.  
**Deadline:** 19 Dec 2026, 23:59 (Vietnam time).  
**Internal feature freeze:** 19 Dec, 12:00.  
**Prototype availability:** through 20 Dec 2026.

| Role | Responsibility |
| --- | --- |
| Human owner / team | Own repository and branch; approve scope/stack/provider; review diffs; stage, commit and push; test live demo; collect genuine user/BTC evidence; submit. |
| ChatGPT | Technical planning, scoped prompts, model/reasoning choice, acceptance criteria, review Codex results, diagnose blockers, propose next task and Git commit message. |
| Codex | Inspect and edit the workspace, implement one task at a time, run checks, report actual results and limitations; never stage, commit, push, alter Git history or deploy autonomously. |

Product AI uses external API calls. Codex model selection and product API model selection are separate decisions. The provider and exact product model IDs have not been selected in the supplied proposal.

## 2. Human-in-the-loop working procedure (mandatory)

The phase table is a roadmap, **not a pre-authorized sequence of commands or prompts**. The human owner controls when a task is accepted, and only ChatGPT produces the next task prompt after receiving the human owner's review. Codex must stop at the end of the active prompt. Never run the next phase automatically.

For every phase, use this loop:

1. Start from the last human-accepted checkpoint. Obtain the actual repository status, commit and relevant existing code before assuming the next phase is ready.
2. ChatGPT sends **one** bounded prompt with task/attempt ID, Codex model, reasoning effort, in/out scope, acceptance checks and proposed human-only commit message.
3. Codex implements only that attempt, runs relevant checks, then returns a report (changed files, actual commands/results, observed limitations, Git diff summary). It stops without staging, committing, pushing or beginning another task.
4. **Human verification is required after every prompt**, even when Codex reports success: review Git diff and test the changed behavior personally. Run the documented development server when applicable; inspect the page, interaction, browser console, terminal and previously working flow as relevant. Share the Codex report, screenshots/error text and observations with ChatGPT, with credentials redacted.
5. If any gate is red, **do not start a new feature or treat the phase as finished**. ChatGPT produces one focused correction prompt using the actual defect. The correction receives its own attempt ID (e.g. P2.2 or P2-fix-02), model/effort, scope and checks. Repeat steps 3–5 until the owner explicitly confirms acceptance. Codex must not overwrite unrelated uncommitted edits.
6. After owner acceptance, stage reviewed paths, commit and push manually using the actual completed-scope commit message. Multiple prompt attempts for a single uncommitted phase can be included in one logical commit. A read-only checkpoint has **no commit**; an incomplete/red gate has **no feature commit**.
7. Record the accepted commit hash (or existing hash for a read-only checkpoint), test outcome and unresolved non-blocking limitations. Only then should ChatGPT prepare the next prompt from the actual state.

Use this phase state model:

    READY → RUNNING → AWAITING HUMAN REVIEW
                         ├── DEFECT FOUND → TARGETED FIX → AWAITING HUMAN REVIEW
                         └── HUMAN ACCEPTED → HUMAN COMMIT/PUSH (if changed) → NEXT READY

No backlog-wide prompt, auto-advance, or broad unsolicited refactor. The schedule is adjusted when a gate fails. A reported passing build does not substitute for the owner's review.

**If repository documentation was already committed/pushed:** keep the existing Git history. Replace the local documentation with reviewed revised files; stage and commit only the revised documents as a normal new commit. Do not reset, force-push or recreate the repository. If credentials were accidentally pushed, stop and notify the owner to revoke/rotate them and address the exposure before continuing.

Manual Git review examples (run by the human only):

```bash
git status --short
git diff
git diff --check
git add -- AGENTS.md README.md .gitignore WORKFLOW.md
git diff --cached
git commit -m "docs: establish hackathon repository rules and workflow"
```

For subsequent tasks, replace the staged paths and commit message with the reviewed actual changes. Do not stage unrelated work, credentials or untracked artifacts. Never let Codex perform the commit.

Branch policy: keep main deployable. If teammates are editing concurrently, use short feature branches owned by humans; merge only verified changes. No mandatory elaborate GitFlow for a 3-day hackathon.

## 3. Model selection policy

Proposed primary model for every coding task: **GPT-6.2** in Codex, or its current coding-capable equivalent if that exact label is not present in the user's model picker. The picker has not been inspected; read the actual available labels before starting. The prompt always names a preferred model and effort.

- **Medium:** bounded setup, straightforward UI work, fixtures and docs.
- **High:** state machine, API contracts, AI integration, structured outputs, security, debugging and release gates.
- **Extra High** (only if actually available): difficult unresolved architecture or correctness debugging, not routine implementation. Prefer a smaller reproducible task over indiscriminately increasing effort.

Do not request a stronger model merely to generate boilerplate. Do not confuse this choice with AI_MODEL_FAST/AI_MODEL_REASONING in the deployed product; those are API provider model IDs.

## 4. Sequential build plan and commit gates

Dates are local Vietnam time. The schedule is an internal proposal designed around the remaining competition window, not a schedule mandated by the organizers.

| Task | Target | Codex model / reasoning | Acceptance gate | Human commit message |
| --- | --- | --- | --- | --- |
| P0 — Repository contract | 17 Dec, early | No Codex run required | AGENTS, README, ignore and workflow reviewed; no keys or inputs accidentally tracked | docs: establish hackathon repository rules and workflow |
| P0A — Read-only preflight | 17 Dec, early | GPT-6.2 / Medium | Confirm actual branch, commit, tracked-file inventory, working tree, Node/npm, available UI skills and blockers; owner reviews report | No commit (read-only) |
| P1 — App scaffold | 17 Dec, morning | GPT-6.2 / Medium | React 19+ compatible scaffold, dev server, lint/typecheck/test/build, safe .env.example; inventory available local UI skills | chore: scaffold shadow arena web application |
| P1B — Frontend design foundation | 17 Dec, morning | GPT-6.2 / Medium | UI UX Pro Max design-system plan; Astryx compatibility gate or verified React/Tailwind fallback; shared tokens, primitives, responsive shell; backend unchanged | feat: establish arena design system and ui foundation |
| P2 — Challenge domain + browse | 17 Dec, morning | GPT-6.2 / Medium | One usable synthetic challenge with source/rubric; browse → detail works; schema and weights tested | feat: add challenge catalog and rubric detail |
| P3 — Sprint + session state | 17 Dec, afternoon | GPT-6.2 / High | Start/resume timer, editable text draft, validated submission, coherent flow and recovery | feat: implement solo sprint and practice session flow |
| P4 — AI provider + contracts | 17 Dec, evening | GPT-6.2 / High | Server-only adapter configured; structured question/verdict output validated; error cases tested; no key in client | feat: integrate server-side ai provider and validation |
| P5 — War Room | 18 Dec, morning | GPT-6.2 / High | Three judge perspectives, real context-dependent multi-turn Q&A, explicit mock label, retry/error UX | feat: implement adaptive ai war room |
| P6 — Final Verdict | 18 Dec, midday | GPT-6.2 / High | Rubric scorecard per criterion, deterministic total, evidence checks, limitations, 3–5 actions; tests | feat: add evidence-grounded rubric verdict |
| P7 — UX and complete flow | 18 Dec, afternoon | GPT-6.2 / Medium | Complete flow from fresh browser; Hallmark visual audit, targeted Emil interaction/motion review, Taste only for appropriate entry-facing art direction; preserve backend contracts | feat: polish complete arena rehearsal experience |
| P8 — History (conditional) | 18 Dec, evening | GPT-6.2 / Medium | Only if P1–P7 are green: local history, retry/comparison, clear local storage limitations | feat: add local practice history |
| P9 — Reliability and release | 19 Dec, morning | GPT-6.2 / High | Failure cases, prompt injection, budget controls, test/build; public smoke test after owner-authorized deploy | fix: harden arena demo and release checks |
| P10 — Final docs and handoff | 19 Dec, before freeze | GPT-6.2 / Medium | README matches actual setup, deployment and remaining limitations; links verified by human | docs: finalize prototype setup and demo guide |

**Frontend skill sequencing (no backend migration):** In P1, read the installed skill inventory/manifests and report exact available identifiers. In P1B, use UI UX Pro Max with explicit React/Next.js stack guidance, then try Astryx only as the frontend component layer with a 30-minute compatibility ceiling. Preserve AGENTS.md if Astryx CLI init appends instructions. Use one semantic token system, with a native React/Tailwind fallback if the beta component library causes blockers. Continue P2/P3/P5/P6 using the established design system; P7 explicitly reviews with Hallmark and relevant Emil skills. Use Taste only when a public-facing entry page actually needs art direction. Never turn the full-stack Next.js application into a static export to satisfy a frontend skill. Do not change backend route handlers, AI adapter, provider configuration, API schemas, or session/rubric logic for UI-only tasks. The claude-cowork marketplace has no assumed functionality until the actual local contents are identified.

P4 must not guess provider credentials/model IDs. Choose an accessible provider as a human decision before live API smoke testing. If there is insufficient time or provider access, continue proving the flow with conspicuously labeled mock mode, disclose the limitation, and return to live integration before P9. A mock-only release does not satisfy the project's live-AI quality target.

P8 is the first item to cut; do not cut the adaptive follow-up or evidence-grounded scorecard. Do not build real organizer portal, payment, registration, matchmaking, voice upload or a database before the core flow and public deployment are proven.

## 5. Parallel non-code work (human team)

Run these workstreams in parallel with Codex without introducing simultaneous edits to the same application files.

| Workstream | Target | Output |
| --- | --- | --- |
| Product discovery | 17 Dec | Actually use hustlyspace as student and organizer if demo access is available and permitted. Capture privacy-safe screenshots of concrete friction; do not affect other teams' records. |
| Insight validation | 17–18 Dec | Short interviews/use tests with consenting students and, where possible, organizers. Record genuine anonymized observations, not invented statistics. |
| Challenge content | 17 Dec | One coherent synthetic challenge with realistic brief, constraints and weighted reference rubric. Use actual former contest materials only if public and explicitly permitted. |
| Business feasibility | 18 Dec | Proposed unit economics based on chosen API tariffs/observed usage, assumptions clearly marked; partner workflow, permission gates, sponsored warm-up and a concrete 6-month plan. |
| Demo and submission | 18–19 Dec | Prototype rehearsal, screen recording, one-page memo, folder/share check; use actual live results where available. |

Do not copy confidential information, credentials, real submissions or personal data into the public repo, memo, screenshots or prompts. Distinguish a proposed KPI from a measured metric.

## 6. Release timeline and stop rules

- **17 Dec:** establish a running application and a single usable challenge; prioritize the vertical slice and API foundation over decorative UI.
- **18 Dec:** complete War Room → verdict; verify meaningful follow-up on a changed answer. Then polish and prepare evidence. Cut optional features if blocked.
- **19 Dec 09:00–12:00:** release audit, live smoke test, provider quota/budget controls, public deployment and link check. Freeze features by 12:00. Only fix release-blocking bugs afterward.
- **19 Dec 12:00–17:00:** capture genuine demo and write the Founder Memo using the tested prototype.
- **19 Dec 17:00–21:00:** finalize submission materials and verify public sharing on a fresh/private browser.
- **19 Dec 21:00:** internal submission target. Official deadline 23:59. Upload the two files and submit the shared Drive folder through the hustlyspace form.
- **20 Dec:** keep link accessible through the end of the day; monitor provider quota and demo reliability. Top 8 announcement at 12:00; Demo Day at 15:00 (5-minute demo, 3-minute Q&A).

Stop adding new features if core flow, API reliability, build, deployment or evidence collection is incomplete. Fix the earliest failing gate instead.

## 7. Release acceptance checklist

### Product

- [ ] Arena Home, detail, timer/submission, War Room and verdict are clickable end to end.
- [ ] At least one coherent challenge with honest provenance and weighted rubric.
- [ ] A real provider API call successfully returns a specific grounded question.
- [ ] User provides an answer; a later question materially references the answer.
- [ ] Three planned judge perspectives are represented without redundant questioning.
- [ ] Verdict criterion scores and evidence correspond to the rubric/transcript; deterministic weighted total matches displayed total.
- [ ] Limitations and 3–5 concrete next actions are visible.
- [ ] A second different submission produces appropriately different questions/evidence.
- [ ] User drafts survive recoverable provider errors; no broken buttons or dead ends.

### Engineering / safety

- [ ] No actual credentials in tracked files, screenshots, frontend bundle or browser console.
- [ ] Input/output schemas, score boundaries, evidence references and unknown IDs tested.
- [ ] Malformed provider output, missing key, timeout and rate-limit states verified.
- [ ] Untrusted submissions cannot override the fixed instructions, rubric or allowed judge persona contract.
- [ ] Provider spend and public endpoint abuse controls tested; limits have a documented owner.
- [ ] Actual lint/typecheck/test/build commands run successfully; unrun checks disclosed.
- [ ] Fresh browser and narrow viewport walkthrough passed; live and mock are clearly labeled.
- [ ] Frontend uses one documented design system; keyboard focus/contrast/reduced motion verified; Astryx (if adopted) has passed production build and interactive hydration checks.
- [ ] Frontend skill use has not altered full-stack server runtime, API routes, provider secrets, or rubric/session behavior.
- [ ] Public prototype opens without team account access, and reviewer can start a new session.

### Submission

- [ ] Founder memo is at most one A4 page; first line has actual prototype/repo links.
- [ ] Memo answers the five questions from the booklet: observation with screenshot; affected group/current workaround; Enhance solution; unique AI capability; why hustlyspace should build it (users, payer, six-month direction).
- [ ] Video is at most 3 minutes, demonstrates actual core flow and adaptive AI value without fabricated results.
- [ ] Folder named TEAMNAME_HACK@HUSTLY_2026, exactly two files (memo + video).
- [ ] "Anyone with the link" viewing works; prototype and repo links independently verified.
- [ ] Submit folder URL via hustlyspace by 19 Dec 2026, 23:59.
- [ ] Confirm deployed prototype remains accessible through 20 Dec.

## 8. Standard prompt format for future tasks

```text
Task ID and title
Codex model: [explicit selected model]
Reasoning effort: [explicit level]
Suggested human commit: [exact Conventional Commit message]

Context and objective
- Read AGENTS.md and README.md; inspect current code/diff.
- State the relevant product rule and previous accepted checkpoint.

In scope
- Specific changes and boundaries.

Out of scope
- Explicitly deferred features; no unrelated refactors.

Implementation constraints
- API keys server-only; validated boundaries; synthetic/authorized data.
- For frontend tasks, name the relevant installed skill(s), design-system source,
  and scope; keep backend contracts intact. No static export or competing themes.
- Do not stage, commit, push, change branches or deploy.

Acceptance criteria
- Testable behavior, failure/recovery cases, UI/AI truthfulness.

Verification
- Run actual relevant checks, capture actual outcomes.
- Report tests not run and blockers.

Handoff
- Changed files, summary, results, risks, one suggested commit message.
- Never commit; report "not ready to commit" if gate fails.
```

## 8.1. First live Codex task — P0A (read-only preflight)

**Model:** GPT-6.2 (coding-capable equivalent if absent in the picker).  
**Reasoning:** Medium.  
**Commit:** None. Read-only task; no files should change.

```text
P0A — Repository and development environment preflight (read-only)

Read AGENTS.md, README.md and WORKFLOW.md. Follow the human-in-the-loop
checkpoint policy. The human has already pushed the bootstrap documentation
to GitHub; inspect the actual local repository rather than assuming its state.

1. Confirm current branch, latest commit hash/subject, tracked document names
   and working-tree status using read-only Git commands. Inspect relevant root
   files, existing source/package/lockfiles, and .gitignore rules. Report
   whether the scaffold exists or the repository is documentation-only.
2. Check Node.js, npm and Git versions using their installed version commands.
   Report missing/incompatible local prerequisites without installing anything.
3. Inspect active Codex skill inventory and relevant available installed
   instructions for Astryx, UI UX Pro Max, Hallmark, Taste Skill, Emil Kowalski
   skills and claude-cowork. Report exact available identifiers or unavailable/
   unverified entries; distinguish marketplace visibility from loaded skills.
4. Check whether sensitive-looking files are tracked, based on names and
   safe inspection. Do not print credentials, environment values, private
   repository tokens, full local environment dumps or private contents.
5. Identify blockers and state whether P1 can begin from the observed state.
   Do not scaffold, implement features, install dependencies, modify config,
   make API calls, or modify any files.

Verification: report read-only commands and actual results, current branch
and commit, clean/dirty status, repository structure, tool versions, skill
inventory, blockers and whether P1 is ready for human review. If a check
cannot be performed, state that plainly. No external deployment, network
side effects or Git write operations. Before finishing, confirm the task
did not modify the working tree.

Stop after the report. Do not start P1; await the human's explicit acceptance.
Commit: none (read-only).
```

## 9. Initial implementation prompt — P1 (after human accepts P0A)

**Model:** GPT-6.2 (coding-capable equivalent if absent in the picker).  
**Reasoning:** Medium.  
**Commit (human only):** `chore: scaffold shadow arena web application`

```text
P1 — Scaffold HUSTLY SHADOW-ARENA

Read AGENTS.md, README.md and WORKFLOW.md. Inspect the repository and git status
before touching files. Implement only the initial application foundation on
the proposed Next.js App Router + TypeScript strict + React 19+ + Tailwind + npm
stack, provided there is no existing incompatible implementation. Preserve
all human-written files. Use the currently supported compatible versions
available to you and record the chosen Node requirement and dependencies.
Inspect the actual enabled Codex UI skill identifiers and report availability of
Astryx, UI UX Pro Max, Taste Skill, Hallmark, Emil Kowalski skills and the
claude-cowork marketplace contents when visible. Do not install/update skills,
copy plugin caches, or run Astryx init during this scaffold; the component
library compatibility decision is reserved for P1B. Keep server API runtime
supported by Next.js; no static export.

Requirements:
1. Bring up a minimal working responsive application shell with the product
   name, real navigation to the starting arena route and an original visual
   foundation. Do not create fake completed flows.
2. Establish source directories only as needed. Install dependencies and
   commit-ready lockfile (do not actually stage or commit anything).
3. Configure lint, strict typecheck, a minimal automated test setup and
   production build with clear npm scripts. Add one useful smoke test.
4. Create .env.example with placeholders for future server-side AI provider
   config. Do not configure real keys, call a live AI API, or expose a key via
   NEXT_PUBLIC_ variables. Keep live provider work for P4.
5. Update README to reflect actual prerequisites, install/run/check commands,
   the implemented bootstrap status and remaining MVP scope.
6. Ensure .gitignore protects secret/build files and leaves the lockfile and
   team documentation tracked.

Non-goals: challenge dataset screens beyond shell, timer, AI API calls, persona
logic, scorecards, auth, database, deployment and organizer portal.

Acceptance:
- Dependencies install using the documented package manager.
- Dev server starts and shell loads without runtime errors.
- Documented lint, typecheck, test and production build commands pass.
- No secret values, unrelated diffs, fake claims or broken navigation.

At completion report changed files, what you implemented, actual verification
commands and outcomes, any checks not run, and blockers. Suggested commit:
chore: scaffold shadow arena web application

Do NOT run git add, git commit, git push, branch changes, history changes or
deployment. The human owner alone performs these steps.
```

## 10. Codex prompt — P1B (after accepted P1)

**Model:** GPT-6.2 (or the coding-capable equivalent in the picker).  
**Reasoning:** Medium.  
**Commit (human only):** `feat: establish arena design system and ui foundation`

```text
P1B — Frontend foundation; preserve backend architecture.

Read AGENTS.md, README.md and WORKFLOW.md. Start from accepted P1.
Inspect enabled local skills and read the applicable installed instructions.
Use UI UX Pro Max (actual installed name) with React/Next.js and Tailwind
guidance to define a cohesive product-first design system for student contest
rehearsal. Record the chosen colors, typography, spacing, semantic tokens,
interaction states and responsive/accessibility constraints in one agreed
design-system document plus app CSS. Keep the existing application shell working.

Consider Astryx as the preferred UI component system, not a backend dependency.
Verify exact installed documentation, React 19+ peer compatibility and the
official Next.js prebuilt CSS/provider approach. Test one accessible interactive
component (e.g. dialogue or selector) on the running app. Check keyboard focus,
responsive rendering, hydration and production build. Do not introduce a
second component system. Limit the spike to 30 minutes; if the library blocks
the app, discard only your own experimental changes safely and use accessible
React + Tailwind primitives. Explain the resulting component choice.

If Astryx init writes AGENTS.md, preserve the human-owned instructions; inspect
its diff before retaining any additions. Do not introduce compiler plugins or
machine-wide installations without approval. Do not copy local plugin caches.

Taste, Hallmark and Emil's relevant skills are optional targeted review aids,
not independent sources of competing design systems. Save major polish for P7.
Do not use an unknown claude-cowork capability based on marketplace name.

Preserve Next.js server runtime, routes, API contracts, data schemas, AI provider
configuration, secrets and session behavior. Never configure static export,
move server code to clients, or make any paid AI calls. No new product features,
backend refactors or deployment.

Acceptance:
- One documented design system with shared semantic tokens.
- Working original, responsive app shell, keyboard accessibility and focus.
- Astryx successfully integrated and verified, OR explicit React/Tailwind
  fallback with a documented compatibility blocker.
- Lint, typecheck, tests and production build pass; browser check confirms no
  hydration/interaction errors. Existing P1 checks remain passing.
- Scope is frontend-only; AGENTS and human Git rules preserved.

Report exact skills available/used, component-library choice, changed files,
actual checks/results, missing checks and blockers.
Suggested human commit: feat: establish arena design system and ui foundation

Do not stage, commit, push, change branches or deploy.
```

## 11. Judging alignment

| Booklet criterion | Weight | Evidence to produce |
| --- | ---: | --- |
| Feasibility | 25% | Lean architecture, controllable API cost, material permissions, practical 1–3 month implementation path |
| Insight | 20% | Real user/BTC observations and privacy-safe evidence of preparation gap |
| Vision | 20% | Real contest conversion loop, partner content, B2B sponsored warm-up, six-month roadmap |
| Creativity | 15% | Evidence-grounded multi-role rehearsal, not just a listing extension or a chatbot |
| Product understanding | 10% | Actual use of hustlyspace, student and BTC perspectives when available, concrete documented pain points |
| Prototype & AI | 10% | Clickable full flow, live adaptive follow-up, useful verdict |

Sources: HACK@HUSTLY Booklet pp. 5–10 and PRODUCT PROPOSAL: HUSTLY SHADOW-ARENA §§4–13. Timeline, stack, selected initial personas and feature cuts in this workflow are implementation decisions proposed for the hackathon, not official contest rules or evidence of finished work.
