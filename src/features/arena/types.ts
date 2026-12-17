/**
 * Temporary frontend view-model types for P2-FE.
 * Replace or map from `src/contracts/` and `src/data/` once Backend PRs merge.
 */

export type ChallengeProvenance =
  | "official_partner"
  | "public_material"
  | "ai_simulation";

export type RubricStatus = "official" | "reference";

export type ChallengeDomain =
  | "Product & Strategy"
  | "System Architecture"
  | "Data & AI";

export type ChallengeDifficulty = "Beginner" | "Intermediate" | "Advanced";

export interface RubricCriterion {
  id: string;
  title: string;
  description: string;
  /** Percentage weight (0-100). All criteria in a challenge must sum to 100. */
  weight: number;
}

export interface ChallengeSummary {
  id: string;
  title: string;
  summary: string;
  domain: ChallengeDomain;
  difficulty: ChallengeDifficulty;
  durationMinutes: number;
  provenance: ChallengeProvenance;
  sourceLabel: string;
}

export interface ChallengeDetail extends ChallengeSummary {
  brief: string;
  expectedOutput: string[];
  constraints: string[];
  rubricStatus: RubricStatus;
  rubricNote: string;
  rubric: RubricCriterion[];
}
