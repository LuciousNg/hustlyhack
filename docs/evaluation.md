# Rubric evaluation engine

BE-05 provides the server function `evaluatePracticeSession(input, state)` from `@/lib/evaluation`. The input follows the existing `VerdictRequest` contract. Pass the session state separately in server context. An eligible session is `examining` with exactly four answered turns and a valid submission and transcript. Pass `completed` only for a session that already has a verdict. It cannot be evaluated again through this function. The state and transcript checks establish eligibility within the supplied snapshot. They do not authenticate the history or prevent replay of the same snapshot.

On input rejection the engine returns the existing `{ok: false, code, issues}` validation result. On success it returns `{ok: true, value}` with `value` shaped as `VerdictResponse`. Provider failures propagate as `AiProviderError`. The BE-06 handler validates the HTTP body and completed transcript, invokes the engine with server-side `examining` context and checks the outgoing response. See the [HTTP contract and smoke test](./api-contract.md#final-verdict).

## Prompt, scoring and evidence

The server resolves the challenge by ID from the validated catalog. The evaluation input has four sections.

| Section | Content |
| --- | --- |
| `challengeBrief` | Canonical task, supplied scenario and baseline facts, expected output and constraints |
| `rubric` | Complete rubric with criterion IDs, descriptions, weights, scales and score anchors |
| `candidateEvidence` | Verbatim submission and all four answers, labeled with the same source and one-based answer turn used in citations |
| `judgeContext` | Persona and question text linked to each answer by turn, for interpreting the answer |

The input sends each candidate text once and includes no preselected quotes from earlier questions. The candidate text and judge questions are untrusted data. Only the submission and answers can supply a quotation for the verdict.

For each criterion, the prompt asks the model to check all candidate sources against the score anchors. The rationale uses the work demonstrated or proposed and any partial, missing, unverified or conflicting details. It can cover material points beyond the selected citations. Highlights select key excerpts. Use `observed` for relevant supplied text, including partial or contradictory evidence, and `missing` when there is no relevant evidence. Actions can refine an existing metric's measurement, complete or test an operational rule, add a separate success threshold, or verify the feasibility of a proposed response.

The provider draft uses the verdict fields without `totalScore` and `notice`. The BE-01 validators reject unexpected fields, including model-supplied totals and weights. The server checks one finite in-range score per canonical criterion and calls `calculateWeightedTotal`. That helper divides each score by the canonical maximum because the contract fixes the minimum at zero. It multiplies by the canonical weight, adds the contributions and rounds the total once to two decimal places. The server then adds the fixed practice notice.

Observed references and highlights from the model contain a source, verbatim quote and a one-based turn for answer evidence. The Backend resolves each quote to a single exact occurrence in the selected source and rejects absent or ambiguous matches, including overlapping matches. It computes the zero-based UTF-16 offsets with an exclusive end, then runs the existing validators. The public response still contains both offsets. Missing evidence uses `{kind: "missing", reason: "..."}`. The engine requires action priorities in order and action references to distinct canonical criteria. Exact reference checks establish that the text exists. Whether a quote supports an inference or justifies a particular score still requires evaluation of the output quality.

Evaluation uses REASONING with the configured effort and a 3,072-token engine output target. The Anthropic transport adds a thinking allowance. Its deadline is set by `AI_TIMEOUT_REASONING_MS` and defaults to 30 seconds. One logical evaluation can use the configured bounded retry for an eligible upstream Google 503. Evidence validation failures do not retry. The output cap includes any reasoning tokens counted by the provider, and truncated JSON is rejected. Evaluation size and latency on the real provider still need measurement. Mock mode returns deterministic placeholder scores at the rubric minima with explicit missing evidence and `mode: "mock"`. [Timeout and provider settings](./ai-provider.md#timeout-policy)

## Example

The response below uses synthetic data from `verdictRequest` in [api-examples.json](./api-examples.json) with `challengeId` set to `campus-room-pilot`. An injected test draft supplies scores of 4, 3 and 2 on a 0–5 scale. The backend computes `4/5 × 25 + 3/5 × 35 + 2/5 × 40 = 57`. This is an example of the internal return value's `value` field with a mock fixture, distinct from the default placeholder scores.

```json
{
  "sessionId": "demo-session-01",
  "challengeId": "campus-room-pilot",
  "mode": "mock",
  "verdict": {
    "criteria": [
      {
        "criterionId": "problem-and-evidence",
        "score": 4,
        "rationale": "The submission gives a specific pilot size, but recruitment remains untested.",
        "evidence": {"kind":"observed","references":[{"source":"submission","start":45,"end":58,"quote":"20 volunteers"},{"source":"answer","turn":1,"start":0,"end":37,"quote":"We have not recruited volunteers yet."}]}
      },
      {
        "criterionId": "feasibility",
        "score": 3,
        "rationale": "Answer 4 limits the prototype to synthetic schedules, but does not explain failure recovery.",
        "evidence": {"kind":"observed","references":[{"source":"answer","turn":4,"start":0,"end":64,"quote":"The prototype will use synthetic schedules and no personal data."}]}
      },
      {
        "criterionId": "measurement-and-decision",
        "score": 2,
        "rationale": "Answer 3 defines a task completion measure without a comparison or stop rule.",
        "evidence": {"kind":"observed","references":[{"source":"answer","turn":3,"start":0,"end":59,"quote":"The pilot measures whether volunteers complete one booking."}]}
      }
    ],
    "totalScore": 57,
    "strengths": ["Feasibility: answer 4 plans to use synthetic schedules."],
    "gaps": ["Measurement: answer 3 lacks a stop rule."],
    "confidence": "medium",
    "limitations": ["Only the submitted plan and four practice answers were available."],
    "highlights": [{"source":"answer","turn":4,"start":0,"end":64,"quote":"The prototype will use synthetic schedules and no personal data."}],
    "actions": [
      {"priority":1,"action":"Add a testable detail for Problem and evidence.","criterionIds":["problem-and-evidence"]},
      {"priority":2,"action":"Add a testable detail for Feasibility and safeguards.","criterionIds":["feasibility"]},
      {"priority":3,"action":"Add a testable detail for Measurement and decision.","criterionIds":["measurement-and-decision"]}
    ],
    "notice": "AI-assisted practice, not an official contest result."
  }
}
```
