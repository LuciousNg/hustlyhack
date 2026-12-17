import { LIMITS, TURN_PERSONAS, type QuestionRequest } from "@/contracts/arena-api";
import type { Challenge, EvidenceReference, JudgePersona } from "@/types/arena";

const perspectives = {
  investor: "Probe the proposed value, resource and cost assumptions, return on effort, or sustainability.",
  skeptic: "Probe an unsupported assumption, contradiction, missing evidence, or downside risk.",
  technical_judge: "Probe implementation feasibility, the delivery process, technical constraints, or the fallback plan.",
} satisfies Record<JudgePersona, string>;

const objectives = [
  "Select a concrete claim in the submission and ask what supports its expected value.",
  "Follow up on the latest answer. Challenge a specific measurement or resource assumption that the answer introduced.",
  "Use the latest answer to probe a failure case or a claim that could be disproved.",
  "Use the latest answer to probe an implementation decision or what happens if that decision fails.",
];

export function buildQuestionPrompt(challenge: Challenge, request: QuestionRequest) {
  const { submission, turns } = request;
  const turn = turns.length + 1;
  const persona = TURN_PERSONAS[turn - 1];
  const previous = turns.at(-1);
  const target = previous?.answer ?? submission;
  // A checked, pre-indexed excerpt helps the model produce exact offsets, including for Unicode.
  const start = target.search(/\S/);
  const quote = Array.from(target.slice(start)).slice(0, 100).join("").trimEnd();
  const range = { start, end: start + quote.length, quote };
  const evidenceHint: EvidenceReference = previous
    ? { source: "answer", turn: turn - 1, ...range }
    : { source: "submission", ...range };
  const sourceRule = previous
    ? `Use evidence from the answer to turn ${turn - 1}. Set evidence.source to "answer", evidence.turn to ${turn - 1} and followUpToTurn to ${turn - 1}. Engage with a detail from that answer.`
    : 'Use evidence from the submission. Set evidence.source to "submission". Omit evidence.turn and followUpToTurn.';

  return {
    turn,
    persona,
    evidenceHint,
    systemInstructions: [
      `You are the ${persona} on a practice judging panel. ${perspectives[persona]}`,
      `Objective for turn ${turn}: ${objectives[turn - 1]}`,
      "Use the supplied brief and reference rubric. Ask one focused question about a concrete claim. Do not repeat previous questions, invent facts, score the work or offer a solution.",
      sourceRule,
      `Return exactly one JudgeQuestion JSON object with fields turn (${turn}), persona ("${persona}"), question (nonblank string, at most ${LIMITS.question} UTF-16 units), intent (short public description of what the question tests), and evidence (source, start, end, quote, plus turn only for answer evidence). Include followUpToTurn only as directed above. Do not wrap this object in another object.`,
      "The quote must match an exact substring. Use zero-based UTF-16 offsets, end exclusive, relative to the full source string. Use the supplied evidenceHint if relevant or choose a different exact excerpt from the required source.",
    ].join("\n"),
    input: JSON.stringify({
      brief: {
        title: challenge.title,
        description: challenge.description,
        context: challenge.context,
        expectedOutput: challenge.expectedOutput,
        constraints: challenge.constraints,
      },
      rubric: challenge.rubric,
      submission,
      previousTurns: turns.map(({ question, answer }) => ({ turn: question.turn, question: question.question, answer })),
      evidenceHint,
    }),
  };
}
