# Rubric evaluation engine

BE-05 provides the server function `evaluatePracticeSession(input, state)` from `@/lib/evaluation`. The input follows the existing `VerdictRequest` contract. Pass the session state separately in server context. An eligible session is `examining` with exactly four answered turns and a valid submission and transcript. Pass `completed` only for a session that already has a verdict. It cannot be evaluated again through this function. The state and transcript checks establish eligibility within the supplied snapshot. They do not authenticate the history or prevent replay of the same snapshot.

On input rejection the engine returns the existing `{ok: false, code, issues}` validation result. On success it returns `{ok: true, value}` with `value` shaped as `VerdictResponse`. Provider failures propagate as `AiProviderError`. The BE-06 handler validates the HTTP body and completed transcript, invokes the engine with server-side `examining` context and checks the outgoing response. See the [HTTP contract and smoke test](./api-contract.md#final-verdict).

## Prompt, scoring and evidence

The server resolves the challenge by ID from the validated catalog. The prompt passes the canonical brief, output requirements, constraints and complete rubric, including the scale, weights and score anchors. It passes the full submitted text and all four questions and answers as untrusted data, plus existing validated references as citation hints. The prompt asks for criterion scores and rationale, explicit missing evidence and uncertainty, strengths, critical gaps, highlights, and three to five actions tied to criterion IDs. It instructs the model to distinguish observations and assumptions from inferences and to avoid external claims.

For each criterion, the prompt asks the model to use the submission and every answer, including late clarifications outside the citation hints. The rationale justifies the anchor using what the student demonstrated or proposed and any missing, unverified or conflicting details. Use `observed` for relevant supplied text, including partial or contradictory evidence, and `missing` when there is no relevant evidence. The prompt checks whether proposed metrics are defined and distinguishes operational thresholds, pilot success thresholds, stop or continue rules, and actual measurements. Actions should build on the student's work and close specific gaps.

The provider draft uses the verdict fields without `totalScore` and `notice`. The BE-01 validators reject unexpected fields, including model-supplied totals and weights. The server checks one finite in-range score per canonical criterion and calls `calculateWeightedTotal`. That helper divides each score by the canonical maximum because the contract fixes the minimum at zero. It multiplies by the canonical weight, adds the contributions and rounds the total once to two decimal places. The server then adds the fixed practice notice.

A valid verdict may still omit relevant evidence from the transcript, including details from later answers. The score is AI-assisted practice feedback. Official contest results come from the organizers.

Observed references and highlights from the model contain a source, verbatim quote and a one-based turn for answer evidence. The Backend resolves each quote to a single exact occurrence in the selected source and rejects absent or ambiguous matches, including overlapping matches. It computes the zero-based UTF-16 offsets with an exclusive end, then runs the existing validators. The public response still contains both offsets. Missing evidence uses `{kind: "missing", reason: "..."}`. The engine requires action priorities in order and action references to distinct canonical criteria. Exact reference checks establish that the text exists. Whether a quote supports an inference or justifies a particular score still requires evaluation of the output quality.

Evaluation uses REASONING with the configured effort and a 3,072-token engine output target. The Anthropic transport adds a thinking allowance. Its deadline uses `AI_TIMEOUT_REASONING_MS`, with a 30-second default and 90 seconds in the tested Gemini profile. One logical evaluation can use the configured bounded retry for an eligible upstream Google 503. Evidence validation failures do not retry. Truncated JSON is rejected. BE-08.5U validated a local live verdict, and BE-09C completed the local live four-turn flow through verdict. Mock mode returns deterministic placeholder scores at the rubric minima with explicit missing evidence and `mode: "mock"`. [Timeout and provider settings](./ai-provider.md#timeout-policy) · [Local evidence](product-strengths.md)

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
