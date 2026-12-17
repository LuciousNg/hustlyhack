import { LIMITS, TURN_PERSONAS } from "@/contracts/arena-api";
import type { VerdictDraft } from "@/contracts/arena-validation";
import type { Challenge, CriterionEvidence, CriterionScore, EvidenceReference, JudgeQuestion } from "@/types/arena";

// The domain validators remain authoritative for text lengths, rubric coverage, and evidence.
export type OutputSchema =
  | { type: "string"; enum?: readonly string[] }
  | { type: "number" | "integer"; minimum: number; maximum: number }
  | { type: "array"; items: OutputSchema; minItems: number; maxItems: number }
  | { type: "object"; properties: Record<string, OutputSchema>; required: string[]; additionalProperties: false }
  | { anyOf: OutputSchema[] };

const text: OutputSchema = { type: "string" };
const integer = (minimum: number, maximum: number): OutputSchema => ({ type: "integer", minimum, maximum });
const choice = (...values: string[]): OutputSchema => ({ type: "string", enum: values });
const array = (items: OutputSchema, minItems: number, maxItems: number): OutputSchema =>
  ({ type: "array", items, minItems, maxItems });
const object = (properties: Record<string, OutputSchema>): OutputSchema =>
  ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

const span = {
  start: integer(0, LIMITS.submission - 1),
  end: integer(1, LIMITS.submission),
  quote: text,
};
const submissionEvidence = object({
  source: choice("submission"), ...span,
} satisfies Record<keyof Extract<EvidenceReference, { source: "submission" }>, OutputSchema>);

function answerEvidence(turn: OutputSchema) {
  return object({
    source: choice("answer"), turn, ...span,
  } satisfies Record<keyof Extract<EvidenceReference, { source: "answer" }>, OutputSchema>);
}

export function questionOutputSchema(turn: number) {
  const previousTurn = integer(turn - 1, turn - 1);
  const properties = {
    turn: integer(turn, turn),
    persona: choice(TURN_PERSONAS[turn - 1]),
    question: text,
    evidence: turn === 1 ? submissionEvidence : answerEvidence(previousTurn),
    intent: text,
    ...(turn > 1 ? { followUpToTurn: previousTurn } : {}),
  } satisfies { [K in keyof JudgeQuestion]: OutputSchema };
  return object(properties);
}

export function verdictOutputSchema(rubric: Challenge["rubric"]) {
  const { criteria } = rubric;
  const criterionId = choice(...criteria.map(({ id }) => id));
  const references: OutputSchema = { anyOf: [submissionEvidence, answerEvidence(integer(1, TURN_PERSONAS.length))] };
  const observed = object({
    kind: choice("observed"), references: array(references, 1, 5),
  } satisfies Record<keyof Extract<CriterionEvidence, { kind: "observed" }>, OutputSchema>);
  const missing = object({
    kind: choice("missing"), reason: text,
  } satisfies Record<keyof Extract<CriterionEvidence, { kind: "missing" }>, OutputSchema>);
  const criterion = object({
    criterionId,
    score: { type: "number", minimum: 0, maximum: Math.max(...criteria.map(({ scale }) => scale.max)) },
    rationale: text,
    evidence: { anyOf: [observed, missing] },
  } satisfies Record<keyof CriterionScore, OutputSchema>);
  const action = object({
    priority: integer(1, 5), action: text, criterionIds: array(criterionId, 1, criteria.length),
  } satisfies Record<keyof VerdictDraft["actions"][number], OutputSchema>);
  return object({
    criteria: array(criterion, criteria.length, criteria.length),
    strengths: array(text, 0, 5),
    gaps: array(text, 0, 5),
    confidence: choice("low", "medium", "high"),
    limitations: array(text, 1, 5),
    highlights: array(references, 1, TURN_PERSONAS.length),
    actions: array(action, 3, 5),
  } satisfies Record<keyof VerdictDraft, OutputSchema>);
}
