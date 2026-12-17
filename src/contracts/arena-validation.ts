import type {
  Challenge, CriterionScore, EvidenceReference, FinalVerdict, JudgeQuestion,
  PracticeSession, SessionState, WarRoomTurn,
} from "../types/arena";
import { JUDGE_PERSONAS, SESSION_STATES } from "../types/arena";
import {
  LIMITS, PRACTICE_NOTICE, TURN_PERSONAS,
  ERROR_STATUS, type ApiErrorResponse, type ChallengeResponse, type ChallengesResponse, type QuestionRequest,
  type QuestionResponse, type VerdictRequest, type VerdictResponse,
} from "./arena-api";

export type ValidationRule =
  | "required_field" | "field_type" | "unexpected_field" | "text_bounds" | "number_bounds" | "array_bounds"
  | "allowed_value" | "id_format" | "turn_order" | "persona_order" | "evidence_source" | "evidence_range"
  | "evidence_reference" | "evidence_reference_shape" | "evidence_quote" | "evidence_quote_ambiguous" | "evidence_utf16_offset" | "follow_up_reference" | "latest_answer"
  | "question_normalization" | "duplicate_question" | "criterion_coverage" | "criterion_score" | "criterion_score_bounds" | "action_criteria"
  | "session_identity" | "challenge_identity" | "weighted_total" | "practice_notice";
export type ValidationIssue = { path: string; message: string; rule?: ValidationRule };
export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: "VALIDATION_ERROR" | "CHALLENGE_NOT_FOUND" | "INVALID_SESSION_STATE"; issues: ValidationIssue[] };
type Issues = ValidationIssue[];
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function issue(issues: Issues, path: string, message: string, rule?: ValidationRule) {
  issues.push({ path, message, ...(rule ? { rule } : {}) });
}

function shapeRule(value: unknown, correctType: boolean, rule: ValidationRule): ValidationRule {
  return value === undefined ? "required_field" : correctType ? rule : "field_type";
}
function object(value: unknown, keys: string[], path: string, issues: Issues): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    issue(issues, path, "Expected a plain object.", shapeRule(value, false, "field_type"));
    return {};
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) issue(issues, path, "Unexpected field.", "unexpected_field");
  }
  return value as Record<string, unknown>;
}
function text(value: unknown, path: string, issues: Issues, max: number = LIMITS.rationale, allowEmpty = false) {
  if (typeof value !== "string" || value.length > max || (!allowEmpty && !value.trim())) {
    issue(issues, path, `Expected ${allowEmpty ? "" : "nonblank "}text up to ${max} UTF-16 units.`,
      shapeRule(value, typeof value === "string", "text_bounds"));
  }
}
function number(value: unknown, min: number, max: number, path: string, issues: Issues, integer = false, rule: ValidationRule = "number_bounds") {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    issue(issues, path, `Expected ${integer ? "integer" : "finite number"} in [${min}, ${max}].`,
      shapeRule(value, typeof value === "number", rule));
  }
}
function choice(value: unknown, allowed: readonly string[], path: string, issues: Issues, rule: ValidationRule = "allowed_value") {
  if (typeof value !== "string" || !allowed.includes(value)) {
    issue(issues, path, "Unsupported value.", shapeRule(value, typeof value === "string", rule));
  }
}
function id(value: unknown, path: string, issues: Issues) {
  text(value, path, issues, LIMITS.id);
  if (typeof value === "string" && !ID.test(value)) issue(issues, path, "Expected a lowercase hyphenated ID.", "id_format");
}
function array(value: unknown, min: number, max: number, path: string, issues: Issues): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    issue(issues, path, `Expected ${min}..${max} items.`, shapeRule(value, Array.isArray(value), "array_bounds"));
    return [];
  }
  return value;
}
function texts(value: unknown, min: number, max: number, path: string, issues: Issues) {
  array(value, min, max, path, issues).forEach((item, i) => text(item, `${path}.${i}`, issues));
}
function result<T>(input: unknown, issues: Issues): ValidationResult<T> {
  // Only expose a typed value after all structural and contextual checks succeed.
  return issues.length ? { ok: false, code: "VALIDATION_ERROR", issues } : { ok: true, value: input as T };
}

function rubricShape(value: unknown, path: string, issues: Issues) {
  const rubric = object(value, ["status", "criteria"], path, issues);
  choice(rubric.status, ["simulation", "official_authorized"], `${path}.status`, issues);
  const criteria = array(rubric.criteria, 1, LIMITS.criteria, `${path}.criteria`, issues);
  const ids = new Set<unknown>();
  let weight = 0;
  criteria.forEach((item, i) => {
    const p = `${path}.criteria.${i}`;
    const c = object(item, ["id", "name", "description", "weight", "scale", "levels"], p, issues);
    id(c.id, `${p}.id`, issues);
    if (ids.has(c.id)) issue(issues, `${p}.id`, "Duplicate criterion ID.");
    ids.add(c.id);
    text(c.name, `${p}.name`, issues, 120);
    text(c.description, `${p}.description`, issues);
    number(c.weight, 1, 100, `${p}.weight`, issues, true);
    if (typeof c.weight === "number") weight += c.weight;
    const scale = object(c.scale, ["min", "max"], `${p}.scale`, issues);
    number(scale.min, 0, 0, `${p}.scale.min`, issues);
    number(scale.max, 1, 100, `${p}.scale.max`, issues, true);
    const levels = array(c.levels, 2, 10, `${p}.levels`, issues);
    let previous = -1;
    levels.forEach((level, j) => {
      const l = object(level, ["score", "description"], `${p}.levels.${j}`, issues);
      number(l.score, 0, typeof scale.max === "number" ? scale.max : 100, `${p}.levels.${j}.score`, issues);
      text(l.description, `${p}.levels.${j}.description`, issues);
      if (typeof l.score === "number") {
        if (l.score <= previous || (j === 0 && l.score !== 0) || (j === levels.length - 1 && l.score !== scale.max)) {
          issue(issues, `${p}.levels.${j}.score`, "Anchors must increase and include scale endpoints.");
        }
        previous = l.score;
      }
    });
  });
  if (weight !== 100) issue(issues, `${path}.criteria`, "Weights must sum to exactly 100 percent.");
}

export function validateChallenge(input: unknown): ValidationResult<Challenge> {
  const issues: Issues = [];
  const c = object(input, ["id", "title", "description", "domain", "difficulty", "durationMinutes", "context", "expectedOutput", "constraints", "source", "rubric"], "challenge", issues);
  id(c.id, "challenge.id", issues);
  text(c.title, "challenge.title", issues, 120);
  text(c.description, "challenge.description", issues);
  text(c.domain, "challenge.domain", issues, 80);
  choice(c.difficulty, ["beginner", "intermediate", "advanced"], "challenge.difficulty", issues);
  number(c.durationMinutes, 1, 180, "challenge.durationMinutes", issues, true);
  text(c.context, "challenge.context", issues, 8_000);
  texts(c.expectedOutput, 1, 10, "challenge.expectedOutput", issues);
  texts(c.constraints, 1, 10, "challenge.constraints", issues);
  const source = object(c.source, ["title", "kind", "rights", "rightsNote", "url"], "challenge.source", issues);
  text(source.title, "challenge.source.title", issues, 200);
  choice(source.kind, ["synthetic", "public", "authorized"], "challenge.source.kind", issues);
  choice(source.rights, ["synthetic", "permission_verified"], "challenge.source.rights", issues);
  text(source.rightsNote, "challenge.source.rightsNote", issues);
  if ((source.kind === "synthetic") !== (source.rights === "synthetic")) issue(issues, "challenge.source.rights", "Rights must match provenance.");
  if ("url" in source) {
    text(source.url, "challenge.source.url", issues);
    try {
      const url = new URL(String(source.url));
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    } catch { issue(issues, "challenge.source.url", "Expected an HTTPS URL without credentials."); }
  }
  rubricShape(c.rubric, "challenge.rubric", issues);
  if (source.kind === "synthetic" && c.rubric && typeof c.rubric === "object" && "status" in c.rubric && c.rubric.status !== "simulation") {
    issue(issues, "challenge.rubric.status", "Synthetic challenges require a simulation rubric.");
  }
  return result(input, issues);
}

export function validateChallengesResponse(input: unknown): ValidationResult<ChallengesResponse> {
  const issues: Issues = [];
  const data = object(input, ["challenges"], "response", issues);
  const ids = new Set<string>();
  array(data.challenges, 0, 100, "response.challenges", issues).forEach((item, i) => {
    const checked = validateChallenge(item);
    if (!checked.ok) checked.issues.forEach((x) => issue(issues, `response.challenges.${i}.${x.path}`, x.message));
    else {
      if (ids.has(checked.value.id)) issue(issues, `response.challenges.${i}.id`, "Duplicate challenge ID.");
      ids.add(checked.value.id);
    }
  });
  return result(input, issues);
}

export function validateChallengeId(input: unknown): ValidationResult<string> {
  const issues: Issues = [];
  id(input, "id", issues);
  return result(input, issues);
}

export function validateChallengeResponse(input: unknown, expectedId?: string): ValidationResult<ChallengeResponse> {
  const issues: Issues = [];
  const data = object(input, ["challenge"], "response", issues);
  const checked = validateChallenge(data.challenge);
  if (!checked.ok) issues.push(...checked.issues);
  else if (expectedId !== undefined && checked.value.id !== expectedId) issue(issues, "challenge.id", "Response challenge does not match requested ID.");
  return result(input, issues);
}

function evidenceShape(value: unknown, path: string, issues: Issues) {
  const e = object(value, ["source", "turn", "start", "end", "quote"], path, issues);
  choice(e.source, ["submission", "answer"], `${path}.source`, issues, "evidence_source");
  number(e.start, 0, LIMITS.submission, `${path}.start`, issues, true, "evidence_range");
  number(e.end, 1, LIMITS.submission, `${path}.end`, issues, true, "evidence_range");
  text(e.quote, `${path}.quote`, issues, LIMITS.quote);
  if (typeof e.start === "number" && typeof e.end === "number" && e.end <= e.start) {
    issue(issues, path, "Evidence range must be nonempty.", "evidence_range");
  }
  if (e.source === "answer") number(e.turn, 1, TURN_PERSONAS.length, `${path}.turn`, issues, true, "evidence_reference_shape");
  else if ("turn" in e) issue(issues, `${path}.turn`, "Submission evidence has no turn.", "evidence_reference_shape");
}

function questionShape(value: unknown, path: string, issues: Issues) {
  const q = object(value, ["turn", "persona", "question", "evidence", "intent", "followUpToTurn"], path, issues);
  number(q.turn, 1, TURN_PERSONAS.length, `${path}.turn`, issues, true);
  choice(q.persona, JUDGE_PERSONAS, `${path}.persona`, issues);
  text(q.question, `${path}.question`, issues, LIMITS.question);
  text(q.intent, `${path}.intent`, issues);
  evidenceShape(q.evidence, `${path}.evidence`, issues);
  if ("followUpToTurn" in q) number(q.followUpToTurn, 1, TURN_PERSONAS.length - 1, `${path}.followUpToTurn`, issues, true);
}

function transcriptShape(value: unknown, path: string, issues: Issues) {
  array(value, 0, TURN_PERSONAS.length, path, issues).forEach((item, i) => {
    const t = object(item, ["question", "answer"], `${path}.${i}`, issues);
    questionShape(t.question, `${path}.${i}.question`, issues);
    text(t.answer, `${path}.${i}.answer`, issues, LIMITS.answer);
  });
}

/** References resolve to the actual supplied text, not an invented quote. */
export function evidenceResolves(e: EvidenceReference, submission: string, turns: readonly WarRoomTurn[]): boolean {
  const source = evidenceSource(e, submission, turns);
  return typeof source === "string" && Number.isInteger(e.start) && Number.isInteger(e.end) &&
    e.start >= 0 && e.end > e.start && e.end <= source.length && source.slice(e.start, e.end) === e.quote;
}

function evidenceSource(e: EvidenceReference, submission: string, turns: readonly WarRoomTurn[]) {
  return e.source === "submission" ? submission : turns[e.turn - 1]?.answer;
}

function checkEvidence(e: EvidenceReference, submission: string, turns: readonly WarRoomTurn[], path: string, issues: Issues) {
  if (evidenceResolves(e, submission, turns)) return;
  const source = evidenceSource(e, submission, turns);
  const rule = source === undefined ? "evidence_reference"
    : source.includes(e.quote) ? "evidence_utf16_offset" : "evidence_quote";
  issue(issues, path, "Evidence does not resolve to supplied content.", rule);
}

function questionContext(q: JudgeQuestion, submission: string, previous: WarRoomTurn[], path: string, issues: Issues) {
  const expected = previous.length + 1;
  if (q.turn !== expected) issue(issues, `${path}.turn`, "Turn differs from server order.", "turn_order");
  if (q.persona !== TURN_PERSONAS[expected - 1]) issue(issues, `${path}.persona`, "Persona differs from server order.", "persona_order");
  checkEvidence(q.evidence, submission, previous, `${path}.evidence`, issues);
  if (q.turn === 2 && q.followUpToTurn !== 1) issue(issues, `${path}.followUpToTurn`, "Turn two must follow up on answer one.", "follow_up_reference");
  if (q.followUpToTurn !== undefined && (q.followUpToTurn >= q.turn || q.evidence.source !== "answer" || q.evidence.turn !== q.followUpToTurn)) {
    issue(issues, `${path}.followUpToTurn`, "A follow-up must reference an earlier answer.", "follow_up_reference");
  }
}

function transcriptContext(submission: string, turns: WarRoomTurn[], issues: Issues) {
  turns.forEach((t, i) => questionContext(t.question, submission, turns.slice(0, i), `turns.${i}.question`, issues));
}

function requestShape(input: unknown): ValidationResult<QuestionRequest> {
  const issues: Issues = [];
  const data = object(input, ["sessionId", "challengeId", "submission", "turns"], "request", issues);
  id(data.sessionId, "sessionId", issues);
  id(data.challengeId, "challengeId", issues);
  text(data.submission, "submission", issues, LIMITS.submission);
  transcriptShape(data.turns, "turns", issues);
  return result(input, issues);
}

function requestContext(input: unknown, catalog: readonly Challenge[], forVerdict: boolean): ValidationResult<QuestionRequest> {
  const checked = requestShape(input);
  if (!checked.ok) return checked;
  const value = checked.value;
  if (!catalog.some((c) => c.id === value.challengeId)) return { ok: false, code: "CHALLENGE_NOT_FOUND", issues: [{ path: "challengeId", message: "Unknown challenge." }] };
  const issues: Issues = [];
  transcriptContext(value.submission, value.turns, issues);
  if (issues.length) return result(input, issues);
  if (forVerdict ? value.turns.length !== TURN_PERSONAS.length : value.turns.length >= TURN_PERSONAS.length) {
    return { ok: false, code: "INVALID_SESSION_STATE", issues: [{ path: "turns", message: forVerdict ? "Complete all four answered turns before verdict." : "No further questions remain." }] };
  }
  return checked;
}
export function validateQuestionRequest(input: unknown, catalog: readonly Challenge[]): ValidationResult<QuestionRequest> {
  return requestContext(input, catalog, false);
}
export function validateVerdictRequest(input: unknown, catalog: readonly Challenge[]): ValidationResult<VerdictRequest> {
  return requestContext(input, catalog, true);
}

class RubricScoreError extends Error {
  constructor(message: string, readonly rule: "criterion_coverage" | "criterion_score", readonly path: string) {
    super(message);
  }
}

export function calculateWeightedTotal(rubric: Challenge["rubric"], scores: readonly Pick<CriterionScore, "criterionId" | "score">[]): number {
  const issues: Issues = [];
  rubricShape(rubric, "rubric", issues);
  const byId = new Map(scores.map((s) => [s.criterionId, s.score]));
  if (issues.length || scores.length !== rubric.criteria.length || byId.size !== scores.length) {
    throw new RubricScoreError("Invalid rubric or criterion coverage.", "criterion_coverage", "verdict.criteria");
  }
  let total = 0;
  for (const criterion of rubric.criteria) {
    const score = byId.get(criterion.id);
    if (score === undefined) throw new RubricScoreError("Invalid criterion score.", "criterion_coverage", "verdict.criteria");
    if (!Number.isFinite(score) || score < 0 || score > criterion.scale.max) {
      const index = scores.findIndex((entry) => entry.criterionId === criterion.id);
      throw new RubricScoreError("Invalid criterion score.", "criterion_score", `verdict.criteria.${index}.score`);
    }
    total += (score / criterion.scale.max) * criterion.weight;
  }
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export type VerdictDraft = Omit<FinalVerdict, "totalScore" | "notice">;
const VERDICT_DRAFT_FIELDS = ["criteria", "strengths", "gaps", "confidence", "limitations", "highlights", "actions"];

function verdictShape(input: unknown, issues: Issues, draft = false) {
  const fields = draft ? VERDICT_DRAFT_FIELDS : [...VERDICT_DRAFT_FIELDS, "totalScore", "notice"];
  const v = object(input, fields, "verdict", issues);
  array(v.criteria, 1, LIMITS.criteria, "verdict.criteria", issues).forEach((item, i) => {
    const p = `verdict.criteria.${i}`;
    const c = object(item, ["criterionId", "score", "rationale", "evidence"], p, issues);
    id(c.criterionId, `${p}.criterionId`, issues);
    number(c.score, 0, 100, `${p}.score`, issues, false, "criterion_score_bounds");
    text(c.rationale, `${p}.rationale`, issues);
    const e = object(c.evidence, ["kind", "references", "reason"], `${p}.evidence`, issues);
    choice(e.kind, ["observed", "missing"], `${p}.evidence.kind`, issues);
    if (e.kind === "observed") {
      if ("reason" in e) issue(issues, `${p}.evidence`, "Observed evidence must not declare a missing reason.", "unexpected_field");
      array(e.references, 1, 5, `${p}.evidence.references`, issues).forEach((r, j) => evidenceShape(r, `${p}.evidence.references.${j}`, issues));
    } else {
      if ("references" in e) issue(issues, `${p}.evidence`, "Missing evidence must not contain references.", "unexpected_field");
      text(e.reason, `${p}.evidence.reason`, issues);
    }
  });
  texts(v.strengths, 0, 5, "verdict.strengths", issues);
  texts(v.gaps, 0, 5, "verdict.gaps", issues);
  choice(v.confidence, ["low", "medium", "high"], "verdict.confidence", issues);
  texts(v.limitations, 1, 5, "verdict.limitations", issues);
  array(v.highlights, 1, 4, "verdict.highlights", issues).forEach((r, i) => evidenceShape(r, `verdict.highlights.${i}`, issues));
  array(v.actions, 3, 5, "verdict.actions", issues).forEach((item, i) => {
    const a = object(item, ["priority", "action", "criterionIds"], `verdict.actions.${i}`, issues);
    number(a.priority, i + 1, i + 1, `verdict.actions.${i}.priority`, issues, true);
    text(a.action, `verdict.actions.${i}.action`, issues);
    array(a.criterionIds, 1, LIMITS.criteria, `verdict.actions.${i}.criterionIds`, issues).forEach((c, j) => id(c, `verdict.actions.${i}.criterionIds.${j}`, issues));
  });
  if (!draft) {
    number(v.totalScore, 0, 100, "verdict.totalScore", issues);
    if (v.notice !== PRACTICE_NOTICE) issue(issues, "verdict.notice", "Practice notice is required.", "practice_notice");
  }
}

function validateVerdictContext(v: VerdictDraft, challenge: Challenge, request: VerdictRequest, issues: Issues) {
  let total: number | undefined;
  try {
    total = calculateWeightedTotal(challenge.rubric, v.criteria);
  } catch (error) {
    issue(issues, error instanceof RubricScoreError ? error.path : "verdict.criteria",
      "Scores must cover the canonical rubric exactly and stay within its scales.",
      error instanceof RubricScoreError ? error.rule : "criterion_coverage");
  }
  v.highlights.forEach((e, i) => checkEvidence(e, request.submission, request.turns, `verdict.highlights.${i}`, issues));
  v.criteria.forEach(({ evidence }, i) => {
    if (evidence.kind === "observed") evidence.references.forEach((e, j) =>
      checkEvidence(e, request.submission, request.turns, `verdict.criteria.${i}.evidence.references.${j}`, issues));
  });
  const ids = new Set(challenge.rubric.criteria.map((c) => c.id));
  v.actions.forEach((a, i) => {
    if (new Set(a.criterionIds).size !== a.criterionIds.length || a.criterionIds.some((c) => !ids.has(c))) {
      issue(issues, `verdict.actions.${i}.criterionIds`, "Expected distinct canonical criterion IDs.", "action_criteria");
    }
  });
  return total;
}

function verdictContext(v: FinalVerdict, challenge: Challenge, request: VerdictRequest, issues: Issues) {
  const total = validateVerdictContext(v, challenge, request, issues);
  if (total !== undefined && v.totalScore !== total) issue(issues, "verdict.totalScore", "Total differs from deterministic application score.", "weighted_total");
}

/** Finalize a draft with resolved evidence after the caller has validated the request against the canonical catalog. */
export function finalizeGeneratedVerdict(input: unknown, challenge: Challenge, request: VerdictRequest): ValidationResult<FinalVerdict> {
  const issues: Issues = [];
  verdictShape(input, issues, true);
  if (issues.length) return { ok: false, code: "VALIDATION_ERROR", issues };

  const draft = input as VerdictDraft;
  const totalScore = validateVerdictContext(draft, challenge, request, issues);
  if (totalScore === undefined || issues.length) return { ok: false, code: "VALIDATION_ERROR", issues };

  return { ok: true, value: { ...draft, totalScore, notice: PRACTICE_NOTICE } };
}

function responseIdentity(data: Record<string, unknown>, request: QuestionRequest, issues: Issues) {
  if (data.sessionId !== request.sessionId) issue(issues, "sessionId", "Response session does not match request.", "session_identity");
  if (data.challengeId !== request.challengeId) issue(issues, "challengeId", "Response challenge does not match request.", "challenge_identity");
  choice(data.mode, ["live", "mock"], "mode", issues);
}

/** The caller has already validated the request against the canonical catalog. */
export function validateGeneratedQuestion(input: unknown, request: QuestionRequest): ValidationResult<JudgeQuestion> {
  const issues: Issues = [];
  questionShape(input, "question", issues);
  if (!issues.length) questionContext(input as JudgeQuestion, request.submission, request.turns, "question", issues);
  return result(input, issues);
}

export function validateQuestionResponse(input: unknown, request: QuestionRequest, catalog: readonly Challenge[]): ValidationResult<QuestionResponse> {
  const checked = validateQuestionRequest(request, catalog);
  if (!checked.ok) return checked;
  const issues: Issues = [];
  const data = object(input, ["sessionId", "challengeId", "mode", "question"], "response", issues);
  responseIdentity(data, request, issues);
  const question = validateGeneratedQuestion(data.question, checked.value);
  if (!question.ok) issues.push(...question.issues);
  return result(input, issues);
}

export function validateVerdictResponse(input: unknown, request: VerdictRequest, catalog: readonly Challenge[]): ValidationResult<VerdictResponse> {
  const checked = validateVerdictRequest(request, catalog);
  if (!checked.ok) return checked;
  const issues: Issues = [];
  const data = object(input, ["sessionId", "challengeId", "mode", "verdict"], "response", issues);
  responseIdentity(data, request, issues);
  verdictShape(data.verdict, issues);
  if (!issues.length) verdictContext(data.verdict as FinalVerdict, catalog.find((c) => c.id === request.challengeId)!, request, issues);
  return result(input, issues);
}

const NEXT_STATE: Partial<Record<SessionState, SessionState>> = {
  ready: "sprinting", sprinting: "submitted", submitted: "examining", examining: "completed",
};
export function canTransition(from: SessionState, to: SessionState): boolean { return NEXT_STATE[from] === to; }

export function validateApiErrorResponse(input: unknown): ValidationResult<ApiErrorResponse> {
  const issues: Issues = [];
  const data = object(input, ["error"], "response", issues);
  const error = object(data.error, ["code", "message", "issues", "retryAfterSeconds"], "error", issues);
  choice(error.code, Object.keys(ERROR_STATUS), "error.code", issues);
  text(error.message, "error.message", issues, 300);
  if ("issues" in error) array(error.issues, 1, 20, "error.issues", issues).forEach((item, i) => {
    const detail = object(item, ["path", "message"], `error.issues.${i}`, issues);
    text(detail.path, `error.issues.${i}.path`, issues, 200);
    text(detail.message, `error.issues.${i}.message`, issues, 300);
  });
  if ("retryAfterSeconds" in error) {
    number(error.retryAfterSeconds, 1, 3600, "error.retryAfterSeconds", issues, true);
    if (!["RATE_LIMITED", "AI_UNAVAILABLE"].includes(String(error.code))) issue(issues, "error.retryAfterSeconds", "Retry hint is only allowed for rate limits or unavailable service.");
  }
  return result(input, issues);
}

export function validatePracticeSession(input: unknown, catalog: readonly Challenge[]): ValidationResult<PracticeSession> {
  const issues: Issues = [];
  const s = object(input, ["id", "challengeId", "state", "startedAt", "expiresAt", "submission", "turns", "pendingQuestion", "verdict"], "session", issues);
  id(s.id, "session.id", issues);
  id(s.challengeId, "session.challengeId", issues);
  choice(s.state, SESSION_STATES, "session.state", issues);
  const challenge = catalog.find((c) => c.id === s.challengeId);
  if (!challenge) issue(issues, "session.challengeId", "Unknown challenge.");
  const ready = s.state === "ready";
  for (const key of ["startedAt", "expiresAt"] as const) {
    const date = s[key];
    if (ready) {
      if (date !== null) issue(issues, `session.${key}`, "Ready timestamps must be null.");
    } else if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date) {
      issue(issues, `session.${key}`, "Expected a valid UTC ISO timestamp with milliseconds.");
    }
  }
  if (ready) { if (s.submission !== null) issue(issues, "session.submission", "Ready submission must be null."); }
  else text(s.submission, "session.submission", issues, LIMITS.submission, s.state === "sprinting");
  transcriptShape(s.turns, "session.turns", issues);
  if (s.pendingQuestion !== null) questionShape(s.pendingQuestion, "session.pendingQuestion", issues);
  if (s.verdict !== null) verdictShape(s.verdict, issues);
  if (issues.length) return result(input, issues);
  const session = input as PracticeSession;
  if (!ready && Date.parse(session.expiresAt!) - Date.parse(session.startedAt!) !== challenge!.durationMinutes * 60_000) issue(issues, "session.expiresAt", "Deadline must match canonical duration.");
  if (["ready", "sprinting", "submitted"].includes(session.state) && (session.turns.length || session.pendingQuestion || session.verdict)) issue(issues, "session", "War Room data is not allowed before examining.");
  if (session.state === "examining" && session.verdict) issue(issues, "session.verdict", "Only completed sessions contain a verdict.");
  if (session.state === "completed" && (session.turns.length !== TURN_PERSONAS.length || session.pendingQuestion || !session.verdict)) issue(issues, "session", "Completion requires all answered turns, no pending question and a verdict.");
  if (typeof session.submission === "string") {
    transcriptContext(session.submission, session.turns, issues);
    if (session.pendingQuestion) questionContext(session.pendingQuestion, session.submission, session.turns, "session.pendingQuestion", issues);
    if (session.verdict) verdictContext(session.verdict, challenge!, { sessionId: session.id, challengeId: session.challengeId, submission: session.submission, turns: session.turns }, issues);
  }
  return result(input, issues);
}

/** State changes only; draft/answer updates within a state use validatePracticeSession. */
export function validateSessionTransition(from: unknown, to: unknown, catalog: readonly Challenge[]): ValidationResult<PracticeSession> {
  const before = validatePracticeSession(from, catalog);
  if (!before.ok) return before;
  const after = validatePracticeSession(to, catalog);
  if (!after.ok) return after;
  const a = before.value;
  const b = after.value;
  const issues: Issues = [];
  if (!canTransition(a.state, b.state)) issue(issues, "state", "Invalid lifecycle transition; retry creates a new session.");
  if (a.id !== b.id || a.challengeId !== b.challengeId) issue(issues, "session", "Session identity is immutable.");
  if (a.state !== "ready" && (a.startedAt !== b.startedAt || a.expiresAt !== b.expiresAt)) issue(issues, "session", "Sprint timestamps are immutable after start.");
  if (["submitted", "examining", "completed"].includes(a.state) && a.submission !== b.submission) issue(issues, "submission", "Submitted text is immutable.");
  // Compare semantic fields; JSON object key order has no contract meaning.
  const history = (turns: WarRoomTurn[]) => turns.map(({ question: q, answer }) => [
    answer, q.turn, q.persona, q.question, q.intent, q.followUpToTurn,
    q.evidence.source, q.evidence.start, q.evidence.end, q.evidence.quote,
    q.evidence.source === "answer" ? q.evidence.turn : null,
  ]);
  if (JSON.stringify(history(a.turns)) !== JSON.stringify(history(b.turns))) issue(issues, "turns", "Lifecycle changes must preserve answered turns.");
  return issues.length ? { ok: false, code: "INVALID_SESSION_STATE", issues } : after;
}
