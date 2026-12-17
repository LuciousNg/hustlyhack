import type { VerdictRequest, VerdictResponse } from "@/contracts/arena-api";
import { finalizeGeneratedVerdict, validateVerdictRequest, type ValidationResult, type VerdictDraft } from "@/contracts/arena-validation";
import type { AiProvider, GenerationControl } from "@/lib/ai/provider";
import { AiProviderError } from "@/lib/ai/provider-error";
import { verdictOutputSchema } from "@/lib/ai/output-schema";
import { getChallengeRepository } from "@/lib/challenge-repository";
import type { Challenge, FinalVerdict, SessionState } from "@/types/arena";
import { buildEvaluationPrompt } from "./prompt";

export type EvaluationProviderFactory = (mockDraft: () => VerdictDraft) => AiProvider;

function mockEvaluation(challenge: Challenge, request: VerdictRequest): VerdictDraft {
  const criteria = challenge.rubric.criteria;
  // Placeholder scores demonstrate the contract without claiming to assess the student.
  const exercises = [
    "Identify a claim that needs support for",
    "Describe a way to test an assumption for",
    "Write down a decision rule that relates to",
  ];
  return {
    criteria: criteria.map((criterion) => ({
      criterionId: criterion.id,
      score: criterion.scale.min,
      rationale: "Simulated placeholder score. The submission has not been graded for this criterion.",
      evidence: { kind: "missing", reason: "Mock mode does not assess evidence for criterion scores." },
    })),
    strengths: [],
    gaps: [],
    confidence: "low",
    limitations: ["Simulated AI. Scores demonstrate the format only and do not assess the student."],
    highlights: [request.turns[0].question.evidence],
    actions: exercises.map((exercise, index) => ({
      priority: index + 1,
      action: `${exercise} ${criteria[index % criteria.length].name}.`,
      criterionIds: [criteria[index % criteria.length].id],
    })),
  };
}

export async function evaluateSession(
  input: unknown,
  state: SessionState,
  makeProvider: EvaluationProviderFactory,
  requestId?: string,
  control?: GenerationControl,
): Promise<ValidationResult<VerdictResponse>> {
  const catalog = getChallengeRepository().listChallenges();
  const checked = validateVerdictRequest(input, catalog);
  if (!checked.ok) return checked;
  if (state !== "examining") {
    return {
      ok: false,
      code: "INVALID_SESSION_STATE",
      issues: [{ path: "state", message: "Only fully answered sessions awaiting a verdict can be evaluated." }],
    };
  }

  const request = checked.value;
  const challenge = catalog.find((entry) => entry.id === request.challengeId);
  if (!challenge) throw new AiProviderError("request");

  const provider = makeProvider(() => mockEvaluation(challenge, request));
  const generated = await provider.generate<FinalVerdict>({
    ...buildEvaluationPrompt(challenge, request),
    purpose: "reasoning",
    maxOutputTokens: 3072,
    outputSchema: verdictOutputSchema(challenge.rubric),
    requestId,
    control,
    task: { kind: "verdict" },
    validate: (output) => finalizeGeneratedVerdict(output, challenge, request),
  });
  if (generated.mode !== provider.mode) throw new AiProviderError("output");

  return {
    ok: true,
    value: { sessionId: request.sessionId, challengeId: challenge.id, mode: generated.mode, verdict: generated.value },
  };
}
