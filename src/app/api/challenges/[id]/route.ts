import type { ChallengeResponse } from "@/contracts/arena-api";
import { validateChallengeId } from "@/contracts/arena-validation";
import { getChallengeRepository } from "@/lib/challenge-repository";
import { challengeError } from "../errors";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (new URL(request.url).searchParams.size > 0) return challengeError("VALIDATION_ERROR");

  try {
    // Next.js supplies the already-decoded segment.
    const checked = validateChallengeId((await params).id);
    if (!checked.ok) return challengeError("VALIDATION_ERROR", "Invalid challenge ID.");

    const challenge = getChallengeRepository().findChallenge(checked.value);
    if (!challenge) return challengeError("CHALLENGE_NOT_FOUND");

    return Response.json({ challenge } satisfies ChallengeResponse);
  } catch {
    return challengeError("INTERNAL_ERROR");
  }
}
