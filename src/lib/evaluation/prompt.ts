import type { VerdictRequest } from "@/contracts/arena-api";
import type { Challenge } from "@/types/arena";

const instructions = [
  "Apply the canonical rubric to supplied data only. challengeBrief contains requirements and supplied facts. Cite only candidateEvidence. Use judgeContext only to interpret answers by turn.",
  "Return JSON with exactly criteria, strengths, gaps, confidence, limitations, highlights and actions. Omit totalScore, notice and weights.",
  "For each criterion, check its description and score anchors against the submission and all answers. Include each criterionId once with a finite in-scale score, evidence and a concise rationale.",
  "Explain the anchor using demonstrated or proposed work, partial support and any missing, unverified or conflicting details. Cover material points from multiple sources when relevant, even beyond the selected quotes. Use highlights for key excerpts.",
  "Check whether proposed metrics are defined. Distinguish operational thresholds, success thresholds, stop/continue rules and actual measurements. Give partial credit only where the anchor supports it.",
  'Use {kind:"observed",references:[...]} with 1–5 quotes for relevant evidence, including partial or contradictory support. Use {kind:"missing",reason:"..."} only if no relevant evidence exists.',
  'Each reference has source ("submission" or "answer") and a contiguous verbatim quote occurring once in that source. Add one-based turn for answers only. Omit start and end.',
  'Name the criteria in up to 5 evidence-linked strengths and gaps each. Use confidence "low", "medium" or "high", 1–5 limitations and 1–4 grounded highlights.',
  "Give 3–5 actions {priority,action,criterionIds} numbered from 1. Build on existing work: define a metric if absent or refine its measurement, complete or test the operating rule, add a separate success target, or verify feasibility of the proposed response.",
].join("\n");

export function buildEvaluationPrompt(challenge: Challenge, request: VerdictRequest) {
  return {
    systemInstructions: instructions,
    input: JSON.stringify({
      challengeBrief: {
        title: challenge.title,
        description: challenge.description,
        providedContext: challenge.context,
        expectedOutput: challenge.expectedOutput,
        constraints: challenge.constraints,
      },
      rubric: challenge.rubric,
      candidateEvidence: {
        submission: { source: "submission", text: request.submission },
        answers: request.turns.map(({ question, answer }) => ({
          source: "answer", turn: question.turn, text: answer,
        })),
      },
      judgeContext: request.turns.map(({ question }) => ({
        turn: question.turn, persona: question.persona, question: question.question,
      })),
    }),
  };
}
