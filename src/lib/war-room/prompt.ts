import { LIMITS, TURN_PERSONAS, type QuestionRequest } from "@/contracts/arena-api";
import { evidenceHint, resolveEvidence } from "@/lib/ai/evidence-resolution";
import type { Challenge } from "@/types/arena";

const objectives = [
  "Test the key assumption about user needs, value, feasibility or resources.",
  "Probe an assumption, contradiction or unsupported claim in answer 1. Ask for evidence or a concrete test that advances question 1.",
  "Prioritize an untested assumption, metric, data gap, risk or alternative. Avoid rephrasing resource concerns.",
  "Probe a concrete implementation decision about data flow, conflicts, consistency, failures, tests or edge cases. Ask how a specific case would work or be tested.",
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
    ? `Cite the latest answer. evidence.source="answer", evidence.turn=followUpToTurn=${turn - 1}.`
    : 'Cite a submission claim. evidence.source="submission". Omit evidence.turn and followUpToTurn.';

  return {
    turn,
    persona,
    evidenceHint: hint,
    systemInstructions: [
      `Practice judge ${persona}. ${objectives[turn - 1]}`,
      "Use the brief and rubric. Ask one focused question grounded in the quote. Avoid invented facts, scores and solutions.",
      ...(turn > 2 ? ["Use the submission and previousTurns to find a new implication of the quoted claim that prior questions left open."] : []),
      sourceRule,
      `JSON: turn=${turn}, persona="${persona}", question (one sentence, max ${LIMITS.question} UTF-16 units), intent (short public purpose), evidence {source,quote} and turn fields above.`,
      "Copy a contiguous verbatim quote occurring once in its source. Use evidenceHint only if relevant. Omit start and end.",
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
