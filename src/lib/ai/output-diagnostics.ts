import type { ValidationIssue, ValidationRule } from "@/contracts/arena-validation";

const SHAPE_RULES = {
  required_field: "REQUIRED_FIELD_MISSING",
  field_type: "FIELD_TYPE_INVALID",
  unexpected_field: "OUTPUT_SCHEMA_MISMATCH",
  text_bounds: "OUTPUT_SCHEMA_MISMATCH",
  number_bounds: "OUTPUT_SCHEMA_MISMATCH",
  array_bounds: "OUTPUT_SCHEMA_MISMATCH",
  allowed_value: "ENUM_INVALID",
  id_format: "OUTPUT_SCHEMA_MISMATCH",
  evidence_source: "EVIDENCE_SOURCE_INVALID",
  evidence_range: "EVIDENCE_OFFSET_MISMATCH",
  evidence_reference_shape: "EVIDENCE_REFERENCE_INVALID",
  criterion_score_bounds: "SCORE_OUT_OF_RANGE",
} as const;

const DOMAIN_RULES = {
  turn_order: "TURN_MISMATCH",
  persona_order: "PERSONA_MISMATCH",
  evidence_reference: "EVIDENCE_REFERENCE_INVALID",
  evidence_quote: "EVIDENCE_QUOTE_NOT_FOUND",
  evidence_quote_ambiguous: "EVIDENCE_QUOTE_AMBIGUOUS",
  evidence_utf16_offset: "EVIDENCE_OFFSET_MISMATCH",
  follow_up_reference: "FOLLOW_UP_REFERENCE_INVALID",
  latest_answer: "FOLLOW_UP_REFERENCE_INVALID",
  question_normalization: "QUESTION_INVALID",
  duplicate_question: "QUESTION_INVALID",
  criterion_coverage: "RUBRIC_CRITERION_INVALID",
  criterion_score: "SCORE_OUT_OF_RANGE",
  action_criteria: "RUBRIC_CRITERION_INVALID",
  session_identity: "SESSION_ID_MISMATCH",
  challenge_identity: "CHALLENGE_ID_MISMATCH",
  weighted_total: "SCORE_TOTAL_MISMATCH",
  practice_notice: "OUTPUT_SCHEMA_MISMATCH",
} as const;

const RULES: Record<ValidationRule, string> = { ...SHAPE_RULES, ...DOMAIN_RULES };
const PATH_SEGMENTS = new Set([
  "question", "turn", "persona", "intent", "evidence", "followUpToTurn", "source", "start", "end", "quote",
  "verdict", "criteria", "criterionId", "score", "rationale", "kind", "references", "reason", "strengths", "gaps",
  "confidence", "limitations", "highlights", "actions", "priority", "action", "criterionIds", "totalScore", "notice",
  "response", "sessionId", "challengeId", "mode",
]);

export type OutputDiagnostic = {
  stage: "provider_body" | "provider_json" | "provider_envelope" | "output_json" | "output_shape" | "domain_validation" | "response_envelope";
  category: string;
  rule: string;
  path?: string;
};

export function validationDiagnostics(issues: readonly ValidationIssue[] = [], responseEnvelope = false): OutputDiagnostic[] {
  const diagnostics: OutputDiagnostic[] = [];
  for (const { rule, path } of issues.slice(0, 8)) {
    if (!rule || !Object.hasOwn(RULES, rule)) continue;
    const segments = typeof path === "string" && path.length <= 96 ? path.split(".") : [];
    const safePath = segments.length > 0 && segments.every((segment) => PATH_SEGMENTS.has(segment) || /^(?:0|[1-9][0-9]?)$/.test(segment));
    diagnostics.push({
      stage: responseEnvelope ? "response_envelope" : Object.hasOwn(SHAPE_RULES, rule) ? "output_shape" : "domain_validation",
      category: RULES[rule],
      rule,
      ...(safePath ? { path } : {}),
    });
  }
  return diagnostics.length ? diagnostics : [{
    stage: responseEnvelope ? "response_envelope" : "output_shape",
    category: "OUTPUT_SCHEMA_MISMATCH",
    rule: "validator_rejected_output",
  }];
}
