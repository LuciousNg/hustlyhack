import type { VerdictRequest } from "@/contracts/arena-api";
import { evidenceDraft, resolveEvidence } from "@/lib/ai/evidence-resolution";
import type { Challenge } from "@/types/arena";

const instructions = [
  "Evaluate against the canonical rubric using supplied data only. Use judge questions as context, not claims by the student.",
  "Return a JSON object with exactly criteria, strengths, gaps, confidence, limitations, highlights and actions. The application computes the total and attaches the notice, so omit those and all weights.",
  "For each criterion independently, read its description and score anchors. Check the submission and every answer, including late clarifications. Distinguish absent, partial, contradictory or unverified, and sufficient support. When relevant, distinguish a named metric, proposed thresholds and actual measurements.",
  "Include each criterionId once with a finite score within its scale, evidence, and a concise rationale explaining what supports the chosen anchor and what is still missing or uncertain. Partial evidence alone does not establish that the criterion is met.",
  'Use {kind:"observed",references:[...]} for relevant text, including partial, contradictory or unverified claims. Use {kind:"missing",reason:"..."} only if no relevant evidence exists. Cite 1–5 observed references. verifiedReferences are hints; look beyond them.',
  'Each reference has source ("submission" or "answer") and one contiguous verbatim quote that occurs exactly once in that source. Preserve case, whitespace and punctuation. Add the one-based turn for answers only. Omit start and end.',
  'Give up to 5 evidence-linked strengths and gaps each. Name the relevant criterion. Set confidence to "low", "medium" or "high" and state uncertainty in 1–5 limitations. Include 1–4 grounded highlights. Give 3–5 actions addressing actual gaps with {priority,action,criterionIds}, numbered in order from 1.',
].join("\n");

export function buildEvaluationPrompt(challenge: Challenge, request: VerdictRequest) {
  return {
    systemInstructions: instructions,
    input: JSON.stringify({
      brief: {
        title: challenge.title,
        description: challenge.description,
        context: challenge.context,
        expectedOutput: challenge.expectedOutput,
        constraints: challenge.constraints,
      },
      rubric: challenge.rubric,
      submission: request.submission,
      turns: request.turns.map(({ question, answer }) => ({
        turn: question.turn, persona: question.persona, question: question.question, answer,
      })),
      verifiedReferences: request.turns.map(({ question }) => evidenceDraft(question.evidence))
        .filter((reference) => resolveEvidence(reference, request, "verdict.highlights").ok),
    }),
  };
}
