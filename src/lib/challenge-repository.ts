import { validateChallengesResponse } from "@/contracts/arena-validation";
import { challengeFixtures } from "@/data/challenges";

/** Validate the whole catalog before serving any entry. Keep snapshots private to the repository. */
export function createChallengeRepository(challenges: unknown) {
  const checked = validateChallengesResponse({ challenges });
  if (!checked.ok) throw new Error("Invalid challenge catalog.");

  const catalog = structuredClone(checked.value.challenges);
  return {
    listChallenges: () => structuredClone(catalog),
    findChallenge(id: string) {
      return structuredClone(catalog.find((challenge) => challenge.id === id));
    },
    findRubric(id: string) {
      return structuredClone(catalog.find((challenge) => challenge.id === id)?.rubric);
    },
  };
}

let repository: ReturnType<typeof createChallengeRepository> | undefined;

// Initialize inside the request handler's error boundary so invalid fixtures return JSON 500.
export function getChallengeRepository() {
  return repository ??= createChallengeRepository(challengeFixtures);
}
