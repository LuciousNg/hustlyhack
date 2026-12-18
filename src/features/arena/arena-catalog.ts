import { getChallengeRepository } from "@/lib/challenge-repository";
import type { Challenge } from "@/types/arena";
import { getChallengeById, listChallenges } from "./challenges";
import type { ChallengeDetail, ChallengeSummary } from "./types";

// Only server pages load the repository. The original practice prompts remain
// available for local sprints without sending unsupported IDs to the panel.
function describe(challenge: Challenge): ChallengeSummary {
  const { id, title, description, durationMinutes, difficulty, source } = challenge;
  return {
    id, title, summary: description, durationMinutes,
    domain: challenge.domain === "product" ? "Product & Strategy" : challenge.domain,
    difficulty: ({ beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } as const)[difficulty],
    provenance: source.kind === "public" ? "public_material" : source.kind,
    sourceLabel: source.title,
    hasWarRoom: true,
  };
}

export function arenaCatalog() {
  const server = getChallengeRepository().listChallenges().map(describe);
  return [...server, ...listChallenges().filter(item => !server.some(other => item.id === other.id))];
}

export function arenaChallenge(id: string): ChallengeDetail | null {
  const challenge = getChallengeRepository().findChallenge(id);
  if (!challenge) return getChallengeById(id);
  return {
    ...describe(challenge),
    serverChallenge: challenge,
    brief: [challenge.context, challenge.description].join(" "),
    expectedOutput: challenge.expectedOutput,
    constraints: challenge.constraints,
    rubricStatus: challenge.rubric.status === "simulation" ? "reference" : "official",
    rubricNote: challenge.source.rightsNote,
    rubric: challenge.rubric.criteria.map(({ id, name, description, weight }) => ({
      id, title: name, description, weight,
    })),
  };
}
