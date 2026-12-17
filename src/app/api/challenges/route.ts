import type { ChallengesResponse } from "@/contracts/arena-api";
import { getChallengeRepository } from "@/lib/challenge-repository";
import { challengeError } from "./errors";

export function GET(request: Request) {
  if (new URL(request.url).searchParams.size > 0) return challengeError("VALIDATION_ERROR");

  try {
    const challenges = getChallengeRepository().listChallenges();
    return Response.json({ challenges } satisfies ChallengesResponse);
  } catch {
    return challengeError("INTERNAL_ERROR");
  }
}
