import { LIMITS, TURN_PERSONAS, type QuestionRequest } from "@/contracts/arena-api";
import { evidenceHint, resolveEvidence } from "@/lib/ai/evidence-resolution";
import type { Challenge } from "@/types/arena";

const objectives = [
  "Probe target users, expected value or resource feasibility. Pick the most consequential assumption in the proposal.",
  "Test an assumption, contradiction or unsupported claim in answer 1. Ask for evidence or a concrete check that advances question 1.",
  "Use the latest answer to probe a risk, data gap, metric, assumption or alternative the first two questions left underexplored.",
  "Probe a concrete implementation choice suited to the challenge: workflow, architecture, edge case, data, testing or failure recovery. Revisit time or staffing only for a new technical consequence.",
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
    ? `Ground the question in the latest answer. evidence.source="answer", evidence.turn=followUpToTurn=${turn - 1}.`
    : 'Challenge a submission claim. evidence.source="submission"; omit evidence.turn and followUpToTurn.';

  return {
    turn,
    persona,
    evidenceHint: hint,
    systemInstructions: [
      `Practice judge ${persona}. ${objectives[turn - 1]}`,
      "Use the brief and rubric. Ask one focused question. Avoid invented facts, scores and solutions.",
      ...(previous ? ["Review topics in previousTurns. Avoid rephrasing a question or revisiting a topic without a new line of inquiry."] : []),
      sourceRule,
      `JSON fields: turn=${turn}, persona="${persona}", question (one short sentence, max ${LIMITS.question} UTF-16 units), intent (one public phrase), evidence {source,quote} and turn fields as specified.`,
      "Copy one contiguous quote occurring exactly once in its source. Preserve case, whitespace and punctuation. Use evidenceHint if relevant. Omit start and end.",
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
