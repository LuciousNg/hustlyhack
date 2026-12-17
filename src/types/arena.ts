/** Domain data only. No UI, provider SDK, server configuration or transport imports. */
export const JUDGE_PERSONAS = ["investor", "skeptic", "technical_judge"] as const;
export type JudgePersona = (typeof JUDGE_PERSONAS)[number];
export type Difficulty = "beginner" | "intermediate" | "advanced";

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weight: number; // Integer percent; all criteria sum to 100.
  scale: { min: 0; max: number }; // Positive integer maximum; minimum is always zero.
  levels: { score: number; description: string }[]; // Increasing anchors, including both endpoints.
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  domain: string;
  difficulty: Difficulty;
  durationMinutes: number;
  context: string;
  expectedOutput: string[];
  constraints: string[];
  source: {
    title: string;
    kind: "synthetic" | "public" | "authorized";
    rights: "synthetic" | "permission_verified";
    rightsNote: string;
    url?: string;
  };
  rubric: { status: "simulation" | "official_authorized"; criteria: RubricCriterion[] };
}

/** Zero-based UTF-16 offsets into the exact, untrimmed source; end is exclusive. */
export type EvidenceReference = {
  start: number;
  end: number;
  quote: string;
} & ({ source: "submission" } | { source: "answer"; turn: number });

export interface JudgeQuestion {
  turn: number; // One-based, consecutive; the server selects persona/order.
  persona: JudgePersona;
  question: string;
  evidence: EvidenceReference;
  intent: string; // Public rationale, never a private system prompt or chain of thought.
  followUpToTurn?: number;
}

export interface WarRoomTurn {
  question: JudgeQuestion;
  answer: string;
}

export type CriterionEvidence =
  | { kind: "observed"; references: EvidenceReference[] }
  | { kind: "missing"; reason: string };

export interface CriterionScore {
  criterionId: string;
  score: number;
  rationale: string;
  evidence: CriterionEvidence;
}

export interface FinalVerdict {
  criteria: CriterionScore[];
  totalScore: number; // Application-computed 0..100, rounded to two decimal places.
  strengths: string[];
  gaps: string[];
  confidence: "low" | "medium" | "high";
  limitations: string[];
  highlights: EvidenceReference[];
  actions: { priority: number; action: string; criterionIds: string[] }[];
  notice: "AI-assisted practice, not an official contest result.";
}

export const SESSION_STATES = ["ready", "sprinting", "submitted", "examining", "completed"] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export interface PracticeSession {
  id: string; // Client-generated correlation ID, not an auth credential.
  challengeId: string;
  state: SessionState;
  startedAt: string | null; // UTC ISO timestamp, or null only while ready.
  expiresAt: string | null; // Sprint deadline; does not expire the War Room.
  submission: string | null; // Editable draft while sprinting, frozen after submission.
  turns: WarRoomTurn[];
  pendingQuestion: JudgeQuestion | null;
  verdict: FinalVerdict | null;
}
