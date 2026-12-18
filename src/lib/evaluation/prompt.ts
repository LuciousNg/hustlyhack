import type { VerdictRequest } from "@/contracts/arena-api";
import { evidenceDraft, resolveEvidence } from "@/lib/ai/evidence-resolution";
import type { Challenge } from "@/types/arena";

const instructions = [
  "Apply the canonical rubric to supplied data only. Judge questions provide context only.",
  "Return JSON with exactly criteria, strengths, gaps, confidence, limitations, highlights and actions. Omit totalScore, notice and weights.",
  "For each criterion, check its description and score anchors against the submission and every answer. Look beyond verifiedReferences for late or partial evidence.",
  "Include each criterionId once with a finite in-scale score, evidence and a concise rationale. Explain the anchor using what was demonstrated or proposed and any missing, unverified or conflicting details.",
  "Check whether proposed metrics are defined. Distinguish operational thresholds, success thresholds, stop/continue rules and actual measurements. Give partial credit only where the anchor supports it.",
  'Use {kind:"observed",references:[...]} with 1–5 quotes for relevant evidence, including partial or contradictory support. Use {kind:"missing",reason:"..."} only if no relevant evidence exists.',
  'Each reference has source ("submission" or "answer") and a contiguous verbatim quote occurring once in that source. Add one-based turn for answers only. Omit start and end.',
  'Name the criteria in up to 5 evidence-linked strengths and gaps each. Use confidence "low", "medium" or "high", state uncertainty in 1–5 limitations, and give 1–4 grounded highlights. Give 3–5 actions {priority,action,criterionIds} numbered from 1. Build on existing work to close specific gaps.',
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
