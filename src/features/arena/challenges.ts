import type { BadgeTone } from "@/components/ui";
import type {
  ChallengeDetail,
  ChallengeDifficulty,
  ChallengeDomain,
  ChallengeProvenance,
  ChallengeSummary,
  RubricCriterion,
  RubricStatus,
} from "./types";

export const CHALLENGE_DOMAINS: readonly ChallengeDomain[] = [
  "Product & Strategy",
  "System Architecture",
  "Data & AI",
];

export const CHALLENGE_DIFFICULTIES: readonly ChallengeDifficulty[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

/**
 * Synthetic practice challenges for P2-FE UI verification.
 * No official hustlyspace partnership or real user data is claimed.
 */
const SYNTHETIC_CHALLENGES: readonly ChallengeDetail[] = [
  {
    id: "campus-meal-rescue",
    title: "Campus Surplus Meal Redistribution",
    summary:
      "Design a practical same-day workflow to connect campus canteens with students for safe, low-waste surplus meal pickup.",
    domain: "Product & Strategy",
    difficulty: "Intermediate",
    durationMinutes: 30,
    provenance: "ai_simulation",
    sourceLabel: "Synthetic Rehearsal Prompt · 2026 Practice Set",
    brief:
      "University canteens frequently discard unsold cooked meals after peak lunch and dinner windows, while many students on tight budgets look for affordable evening options. Propose a realistic product and operations plan that reduces waste within campus food-safety boundaries without relying on heavy courier logistics.",
    expectedOutput: [
      "Target user segment and concrete campus friction you are solving first.",
      "End-to-end pickup workflow for canteen staff and students (under 2-minute handoff).",
      "Food-safety, pricing, and no-show mitigation rules.",
      "Key risks and how you would validate demand in week 1 without custom hardware.",
    ],
    constraints: [
      "Maximum 3-hour holding window after meal preparation; pickup-only on campus.",
      "No dedicated delivery fleet or external payment gateway assumed for the pilot.",
      "Must work for canteen staff during busy closing hours with minimal extra taps.",
    ],
    rubricStatus: "reference",
    rubricNote:
      "Reference practice rubric modeled on standard hackathon judging dimensions. Not an official contest scorecard.",
    rubric: [
      {
        id: "problem-insight",
        title: "Problem & User Insight",
        description:
          "Clarity of the target student/canteen pain point, realistic constraints, and evidence-backed assumptions.",
        weight: 25,
      },
      {
        id: "workflow-feasibility",
        title: "Workflow & Operational Feasibility",
        description:
          "Practicality of the pickup flow, food-safety window, and low-friction canteen adoption.",
        weight: 30,
      },
      {
        id: "sustainability-adoption",
        title: "Adoption & Sustainability",
        description:
          "Clear incentives for both sides, no-show prevention, and realistic pilot rollout.",
        weight: 25,
      },
      {
        id: "risk-mitigation",
        title: "Risk & Edge-Case Defense",
        description:
          "Honest handling of liability, supply variability, and measurable validation criteria.",
        weight: 20,
      },
    ],
  },
  {
    id: "offline-exam-checkin",
    title: "Offline-First Event Check-in Sync",
    summary:
      "Architect a resilient attendee check-in flow for crowded campus halls where venue Wi-Fi drops intermittently.",
    domain: "System Architecture",
    difficulty: "Advanced",
    durationMinutes: 45,
    provenance: "ai_simulation",
    sourceLabel: "Synthetic Rehearsal Prompt · Systems Track",
    brief:
      "At large student hackathons, hundreds of participants arrive within a 20-minute window while basement or auditorium Wi-Fi degrades. Design the client/server sync architecture for volunteer check-in devices so organizers never double-issue badges or lose attendance records.",
    expectedOutput: [
      "Local-first storage and queue model for volunteer devices.",
      "Conflict resolution strategy when two volunteers scan the same ticket offline.",
      "Security model for offline QR verification without exposing full attendee PII.",
      "Failure recovery steps when a device loses battery before syncing.",
    ],
    constraints: [
      "Must verify tickets in under 500ms even with zero internet connectivity.",
      "Must not store raw sensitive personal data in unencrypted browser storage.",
      "Volunteers use standard mobile browsers without installing native apps.",
    ],
    rubricStatus: "reference",
    rubricNote:
      "Reference systems rubric for practice rehearsal. Not an official contest scorecard.",
    rubric: [
      {
        id: "consistency-conflicts",
        title: "Data Consistency & Conflict Handling",
        description:
          "Idempotency, deterministic merge rules, and duplicate check-in handling.",
        weight: 35,
      },
      {
        id: "latency-recovery",
        title: "Offline Latency & Recovery",
        description:
          "Sub-500ms local verification and resilient background sync/retry behavior.",
        weight: 25,
      },
      {
        id: "security-privacy",
        title: "Security & Privacy Boundaries",
        description:
          "Signed ticket payloads, minimal PII exposure, and revocation limits.",
        weight: 20,
      },
      {
        id: "tradeoff-clarity",
        title: "Architectural Trade-offs",
        description:
          "Explicit acknowledgement of CAP/UX trade-offs and operational fallbacks.",
        weight: 20,
      },
    ],
  },
  {
    id: "citation-study-assistant",
    title: "Citation-Bounded Coursework Reviewer",
    summary:
      "Specify an AI study helper that critiques student drafts using only uploaded lecture notes and discloses missing evidence.",
    domain: "Data & AI",
    difficulty: "Beginner",
    durationMinutes: 25,
    provenance: "public_material",
    sourceLabel: "Public Practice Brief · Open Educational Example",
    brief:
      "Students want quick feedback on practice essays before office hours, but generic chatbots often invent citations or rewrite the answer for them. Outline how your assistant grounds feedback strictly in supplied course notes and refuses to fabricate missing sources.",
    expectedOutput: [
      "Input/output contract separating supplied lecture snippets from student claims.",
      "Grounding rule for when evidence is insufficient or contradictory.",
      "Guardrails preventing the tool from writing the student's assignment.",
      "Simple evaluation plan using synthetic test cases.",
    ],
    constraints: [
      "Must run within a low-cost single-turn or two-turn API budget per draft.",
      "Every critique point must cite a passage ID or explicitly mark 'insufficient evidence'.",
    ],
    rubricStatus: "reference",
    rubricNote:
      "Reference educational rubric for AI-assisted practice. Not an official contest scorecard.",
    rubric: [
      {
        id: "grounding-control",
        title: "Grounding & Hallucination Control",
        description:
          "Strict separation of source evidence, inference, and missing-evidence markers.",
        weight: 35,
      },
      {
        id: "evaluation-plan",
        title: "Evaluation & Verification",
        description:
          "Testable pass/fail criteria using contrasting synthetic inputs.",
        weight: 25,
      },
      {
        id: "scope-cost",
        title: "Scope & Cost Discipline",
        description:
          "Bounded prompt context, token limits, and realistic fallback handling.",
        weight: 20,
      },
      {
        id: "pedagogical-ux",
        title: "Learning-First UX",
        description:
          "Actionable guidance that coaches the student instead of replacing their work.",
        weight: 20,
      },
    ],
  },
];

export function listChallenges(filters?: {
  domain?: string | null;
  difficulty?: string | null;
}): ChallengeSummary[] {
  return SYNTHETIC_CHALLENGES.filter((challenge) => {
    if (filters?.domain && filters.domain !== "all" && challenge.domain !== filters.domain) {
      return false;
    }
    if (
      filters?.difficulty &&
      filters.difficulty !== "all" &&
      challenge.difficulty !== filters.difficulty
    ) {
      return false;
    }
    return true;
  }).map((detail) => ({
    id: detail.id,
    title: detail.title,
    summary: detail.summary,
    domain: detail.domain,
    difficulty: detail.difficulty,
    durationMinutes: detail.durationMinutes,
    provenance: detail.provenance,
    sourceLabel: detail.sourceLabel,
  }));
}

export function getChallengeById(id: string): ChallengeDetail | null {
  return SYNTHETIC_CHALLENGES.find((challenge) => challenge.id === id) ?? null;
}

export function getRubricTotalWeight(rubric: readonly RubricCriterion[]): number {
  return rubric.reduce((sum, item) => sum + item.weight, 0);
}

export function getProvenanceMeta(provenance: ChallengeProvenance): {
  label: string;
  tone: BadgeTone;
} {
  switch (provenance) {
    case "synthetic":
      return { label: "Original simulation", tone: "info" };
    case "authorized":
      return { label: "Authorized material", tone: "neutral" };
    case "official_partner":
      return { label: "Official Partner", tone: "success" };
    case "public_material":
      return { label: "Public Material", tone: "info" };
    case "ai_simulation":
      return { label: "AI-generated Simulation", tone: "warning" };
  }
}

export function getRubricStatusMeta(status: RubricStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "official":
      return { label: "Official Rubric", tone: "success" };
    case "reference":
      return { label: "Reference Rubric", tone: "warning" };
  }
}
