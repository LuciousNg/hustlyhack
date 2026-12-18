import { LIMITS } from "@/contracts/arena-api";
import type { ValidationResult, ValidationRule, VerdictDraft } from "@/contracts/arena-validation";
import type { CriterionEvidence, CriterionScore, EvidenceReference, JudgeQuestion, WarRoomTurn } from "@/types/arena";

type SubmissionEvidence = Extract<EvidenceReference, { source: "submission" }>;
type AnswerEvidence = Extract<EvidenceReference, { source: "answer" }>;
export type EvidenceDraft = Pick<SubmissionEvidence, "source" | "quote"> | Pick<AnswerEvidence, "source" | "turn" | "quote">;
export type QuestionDraft = Omit<JudgeQuestion, "evidence"> & { evidence: EvidenceDraft };
type ObservedEvidence = { kind: "observed"; references: EvidenceDraft[] };
export type CriterionEvidenceDraft = Extract<CriterionEvidence, { kind: "missing" }> | ObservedEvidence;
export type CriterionDraft = Omit<CriterionScore, "evidence"> & { evidence: CriterionEvidenceDraft };
export type AiVerdictDraft = Omit<VerdictDraft, "criteria" | "highlights"> & {
  criteria: CriterionDraft[];
  highlights: EvidenceDraft[];
};

type EvidenceSources = { submission: string; turns: readonly WarRoomTurn[] };

export function evidenceDraft(reference: EvidenceReference): EvidenceDraft {
  const { source, quote } = reference;
  return source === "answer" ? { source, turn: reference.turn, quote } : { source, quote };
}

function canonicalText(draft: EvidenceDraft, sources: EvidenceSources): string | undefined {
  return draft.source === "answer" ? sources.turns[draft.turn - 1]?.answer : sources.submission;
}

function invalid(path: string, rule: ValidationRule): ValidationResult<never> {
  return { ok: false, code: "VALIDATION_ERROR", issues: [{ path, rule, message: "AI evidence could not be resolved." }] };
}

function plainObject(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value))) return value as Record<string, unknown>;
}

function locate(source: string, quote: string): { start: number; end: number } | { rule: "evidence_quote" | "evidence_quote_ambiguous" } {
  const start = source.indexOf(quote);
  if (start < 0) return { rule: "evidence_quote" };
  // Advance one code unit to detect overlapping occurrences as well.
  if (source.indexOf(quote, start + 1) >= 0) return { rule: "evidence_quote_ambiguous" };
  return { start, end: start + quote.length };
}

export function resolveEvidence(input: unknown, sources: EvidenceSources, path: string): ValidationResult<EvidenceReference> {
  const raw = plainObject(input);
  if (!raw) return invalid(path, input === undefined ? "required_field" : "field_type");
  const { source, turn, quote } = raw;
  if (source === undefined) return invalid(`${path}.source`, "required_field");
  if (source !== "submission" && source !== "answer") return invalid(`${path}.source`, "evidence_source");
  const keys = source === "answer" ? ["source", "quote", "turn"] : ["source", "quote"];
  if (Object.keys(raw).some((key) => !keys.includes(key))) return invalid(path, "unexpected_field");
  if (typeof quote !== "string") return invalid(`${path}.quote`, quote === undefined ? "required_field" : "field_type");
  if (!quote.trim() || quote.length > LIMITS.quote) return invalid(`${path}.quote`, "text_bounds");
  let draft: EvidenceDraft = { source: "submission", quote };
  if (source === "answer") {
    if (typeof turn !== "number" || !Number.isInteger(turn) || turn < 1 || turn > sources.turns.length) {
      return invalid(`${path}.turn`, turn === undefined ? "required_field" : "evidence_reference");
    }
    draft = { source, turn, quote };
  }
  const text = canonicalText(draft, sources);
  if (text === undefined) return invalid(`${path}.turn`, "evidence_reference");
  const match = locate(text, quote);
  if ("rule" in match) return invalid(`${path}.quote`, match.rule);
  return { ok: true, value: { ...draft, ...match } };
}

// Widen a server-chosen excerpt when it repeats. The model still selects its own quote.
export function evidenceHint(draft: EvidenceDraft, sources: EvidenceSources): EvidenceDraft {
  const text = canonicalText(draft, sources);
  if (text === undefined || !("rule" in locate(text, draft.quote))) return draft;
  if (text.length <= LIMITS.quote && text.trim()) return { ...draft, quote: text };
  const points = Array.from(text);
  const count = Math.floor(LIMITS.quote / 2); // Never split a surrogate pair or exceed the UTF-16 cap.
  const candidates = [points.slice(0, count).join(""), points.slice(-count).join("")];
  const quote = candidates.find((candidate) => candidate.trim() && !("rule" in locate(text, candidate)));
  return quote === undefined ? draft : { ...draft, quote };
}

export function resolveQuestionEvidence(input: unknown, sources: EvidenceSources): ValidationResult<unknown> {
  const draft = plainObject(input);
  if (!draft) return { ok: true, value: input }; // Let the domain validator diagnose the outer shape.
  const evidence = resolveEvidence(draft.evidence, sources, "question.evidence");
  return evidence.ok ? { ok: true, value: { ...draft, evidence: evidence.value } } : evidence;
}

export function resolveVerdictEvidence(input: unknown, sources: EvidenceSources): ValidationResult<unknown> {
  const draft = plainObject(input);
  if (!draft) return { ok: true, value: input };

  function references(entries: unknown, max: number, path: string): ValidationResult<unknown> {
    if (!Array.isArray(entries) || entries.length > max) return { ok: true, value: entries };
    const value: EvidenceReference[] = [];
    for (const [i, entry] of entries.entries()) {
      const resolved = resolveEvidence(entry, sources, `${path}.${i}`);
      if (!resolved.ok) return resolved;
      value.push(resolved.value);
    }
    return { ok: true, value };
  }

  const highlights = references(draft.highlights, 4, "verdict.highlights");
  if (!highlights.ok) return highlights;
  let criteria = draft.criteria;
  if (Array.isArray(criteria) && criteria.length <= LIMITS.criteria) {
    const resolved: unknown[] = [];
    for (const [i, entry] of criteria.entries()) {
      const criterion = plainObject(entry);
      const evidence = plainObject(criterion?.evidence);
      if (evidence?.kind === "observed") {
        const refs = references(evidence.references, 5, `verdict.criteria.${i}.evidence.references`);
        if (!refs.ok) return refs;
        resolved.push({ ...criterion, evidence: { ...evidence, references: refs.value } });
      } else {
        resolved.push(entry);
      }
    }
    criteria = resolved;
  }
  return { ok: true, value: { ...draft, criteria, highlights: highlights.value } };
}
