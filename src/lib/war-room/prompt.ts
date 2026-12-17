import { LIMITS, TURN_PERSONAS, type QuestionRequest } from "@/contracts/arena-api";
import { evidenceHint, resolveEvidence } from "@/lib/ai/evidence-resolution";
import type { Challenge, JudgePersona } from "@/types/arena";

const perspectives = {
  investor: "Value, cost, resources, return, sustainability.",
  skeptic: "Assumptions, contradictions, missing evidence, risk.",
  technical_judge: "Feasibility, delivery, technical constraints, fallback.",
} satisfies Record<JudgePersona, string>;

const objectives = [
  "Test the evidence for a value claim.",
  "Test a measurement or resource assumption introduced in the answer.",
  "Probe a failure case or a falsifiable claim.",
  "Probe implementation or fallback behavior.",
];

export function buildQuestionPrompt(challenge: Challenge, request: QuestionRequest) {
  const { submission, turns } = request;
  const turn = turns.length + 1;
  const persona = TURN_PERSONAS[turn - 1];
  const previous = turns.at(-1);
  const target = previous?.answer ?? submission;
  // An exact excerpt can help the model choose a grounded, unambiguous citation.
  const start = target.search(/\S/);
  const quote = Array.from(target.slice(start)).slice(0, 100).join("").trimEnd();
  const hint = evidenceHint(previous ? { source: "answer", turn: turn - 1, quote } : { source: "submission", quote }, request);
  const sourceRule = previous
    ? `Challenge a detail in the latest answer. evidence.source="answer", evidence.turn=followUpToTurn=${turn - 1}.`
    : 'Challenge a submission claim. evidence.source="submission"; omit evidence.turn and followUpToTurn.';

  return {
    turn,
    persona,
    evidenceHint: hint,
    systemInstructions: [
      `Practice judge ${persona}: ${perspectives[persona]} ${objectives[turn - 1]}`,
      "Use the brief and rubric. Ask one focused, grounded question. Avoid repetition, invented facts, scores and solutions.",
      sourceRule,
      `JSON fields: turn=${turn}, persona="${persona}", question (one short sentence, max ${LIMITS.question} UTF-16 units), intent (one public phrase), evidence {source,quote} and turn fields as specified.`,
      "Quote one contiguous passage that occurs exactly once in the chosen source. Copy it verbatim with original case, whitespace and punctuation. Use evidenceHint if relevant. Omit start and end.",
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
      previousTurns: turns.map(({ question, answer }) => ({ question: question.question, answer })),
      ...(resolveEvidence(hint, request, "question.evidence").ok ? { evidenceHint: hint } : {}),
    }),
  };
}
