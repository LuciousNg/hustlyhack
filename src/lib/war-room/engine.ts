import { Buffer } from "node:buffer";
import type { Challenge, JudgeQuestion } from "@/types/arena";
import type { AiMode, QuestionRequest, QuestionResponse } from "@/contracts/arena-api";
import { validateGeneratedQuestion } from "@/contracts/arena-validation";
import type { AiProvider, GenerationControl, ModelPurpose } from "@/lib/ai/provider";
import { resolveQuestionEvidence, type QuestionDraft } from "@/lib/ai/evidence-resolution";
import { AiProviderError } from "@/lib/ai/provider-error";
import { questionOutputSchema } from "@/lib/ai/output-schema";
import { buildQuestionPrompt } from "./prompt";

export type QuestionProviderFactory = (mockQuestion: () => QuestionDraft) => AiProvider;

export interface QuestionPerformance {
  promptConstructionMs?: number;
  providerRequestMs?: number;
  structuredOutputValidationMs?: number;
  systemPromptBytes?: number;
  promptDataBytes?: number;
  purpose?: ModelPurpose;
  mode?: AiMode;
}

function comparable(question: string) {
  return question.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");
}

function mockQuestion(prompt: ReturnType<typeof buildQuestionPrompt>): QuestionDraft {
  const { turn, persona, evidenceHint } = prompt;
  const followUp = evidenceHint.source === "answer";
  const quote = `“${Array.from(evidenceHint.quote).slice(0, 100).join("")}”`;
  const question = [
    `What evidence would justify investing pilot resources in the claim ${quote}?`,
    /measure|metric|count|success|rate|đo|tỷ lệ|số lượt/i.test(evidenceHint.quote)
      ? `What denominator would make the measurement in ${quote} comparable across weeks?`
      : `What observation would show that the cost or value assumption in ${quote} is wrong?`,
    `What result would make you reconsider the assumption in ${quote}?`,
    `What fallback would you use if the approach in ${quote} fails during the pilot?`,
  ][turn - 1];
  return {
    turn, persona, question, evidence: evidenceHint,
    intent: `Simulated question to probe ${followUp ? "the latest answer" : "a submission claim"}.`,
    ...(followUp ? { followUpToTurn: turn - 1 } : {}),
  };
}

export async function generateQuestion(
  request: QuestionRequest,
  challenge: Challenge,
  makeProvider: QuestionProviderFactory,
  timing: QuestionPerformance,
  requestId?: string,
  control?: GenerationControl,
): Promise<QuestionResponse> {
  const promptStarted = performance.now();
  const prompt = buildQuestionPrompt(challenge, request);
  const outputSchema = questionOutputSchema(prompt.turn);
  timing.promptConstructionMs = performance.now() - promptStarted;
  timing.systemPromptBytes = Buffer.byteLength(prompt.systemInstructions);
  timing.promptDataBytes = Buffer.byteLength(prompt.input);
  const provider = makeProvider(() => mockQuestion(prompt));
  const previousQuestions = new Set(request.turns.map(({ question }) => comparable(question.question)));
  const envelope = { sessionId: request.sessionId, challengeId: challenge.id, mode: provider.mode };
  const purpose: ModelPurpose = prompt.turn === 2 || prompt.turn === 4 ? "reasoning" : "fast";
  timing.mode = provider.mode;
  timing.purpose = purpose;
  const providerStarted = performance.now();
  try {
    const generated = await provider.generate<JudgeQuestion>({
      purpose,
      systemInstructions: prompt.systemInstructions,
      input: prompt.input,
      maxOutputTokens: purpose === "fast" ? 640 : 1024,
      outputSchema,
      requestId,
      control,
      task: { kind: "question", turn: prompt.turn },
      validate(output) {
        const validationStarted = performance.now();
        try {
          const resolved = resolveQuestionEvidence(output, request);
          if (!resolved.ok) return resolved;
          const checked = validateGeneratedQuestion(resolved.value, request);
          if (!checked.ok) return checked;
          const { question, evidence, followUpToTurn } = checked.value;
          const normalized = comparable(question);
          if (!normalized || previousQuestions.has(normalized)) return {
            ok: false, issues: [{
              path: "question.question", rule: normalized ? "duplicate_question" : "question_normalization",
              message: "Expected a substantive, distinct question.",
            }],
          };
          if (prompt.turn > 1 && (evidence.source !== "answer" || evidence.turn !== prompt.turn - 1 || followUpToTurn !== evidence.turn)) {
            return { ok: false, issues: [{
              path: "question.evidence", rule: "latest_answer", message: "Expected a reference to the latest answer.",
            }] };
          }
          return checked;
        } finally {
          timing.structuredOutputValidationMs = performance.now() - validationStarted;
        }
      },
    });
    if (generated.mode !== envelope.mode) throw new AiProviderError("output");
    return { ...envelope, question: generated.value };
  } finally {
    timing.providerRequestMs = Math.max(0, performance.now() - providerStarted - (timing.structuredOutputValidationMs ?? 0));
  }
}
