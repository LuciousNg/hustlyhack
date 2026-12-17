import type { Challenge, JudgeQuestion } from "@/types/arena";
import type { QuestionRequest, QuestionResponse } from "@/contracts/arena-api";
import { validateQuestionResponse } from "@/contracts/arena-validation";
import type { AiProvider, ModelPurpose } from "@/lib/ai/provider";
import { AiProviderError } from "@/lib/ai/provider-error";
import { buildQuestionPrompt } from "./prompt";

export type QuestionProviderFactory = (mockQuestion: () => JudgeQuestion) => AiProvider;

function comparable(question: string) {
  return question.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");
}

function mockQuestion(prompt: ReturnType<typeof buildQuestionPrompt>): JudgeQuestion {
  const { turn, persona, evidenceHint } = prompt;
  const followUp = evidenceHint.source === "answer";
  const quote = `“${evidenceHint.quote}”`;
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

export async function generateQuestion(request: QuestionRequest, challenge: Challenge, makeProvider: QuestionProviderFactory): Promise<QuestionResponse> {
  const prompt = buildQuestionPrompt(challenge, request);
  const provider = makeProvider(() => mockQuestion(prompt));
  const previousQuestions = new Set(request.turns.map(({ question }) => comparable(question.question)));
  const envelope = { sessionId: request.sessionId, challengeId: challenge.id, mode: provider.mode };
  const purpose: ModelPurpose = prompt.turn === 2 || prompt.turn === 4 ? "reasoning" : "fast";
  const generated = await provider.generate<JudgeQuestion>({
    purpose,
    systemInstructions: prompt.systemInstructions,
    input: prompt.input,
    maxOutputTokens: purpose === "fast" ? 768 : 1024,
    timeoutMs: 30_000,
    validate(output) {
      const checked = validateQuestionResponse({ ...envelope, question: output }, request, [challenge]);
      if (!checked.ok) return checked;
      const { question, evidence, followUpToTurn } = checked.value.question;
      const normalized = comparable(question);
      if (!normalized || previousQuestions.has(normalized)) return { ok: false };
      if (prompt.turn > 1 && (evidence.source !== "answer" || evidence.turn !== prompt.turn - 1 || followUpToTurn !== evidence.turn)) {
        return { ok: false };
      }
      return { ok: true, value: checked.value.question };
    },
  });
  if (generated.mode !== envelope.mode) throw new AiProviderError("output");
  return { ...envelope, question: generated.value };
}
