import { parseHustlyspaceMetadata, type CompetitionType } from "@/contracts/hustlyspace-integration";
import type { Challenge } from "@/types/arena";

const HUSTLYSPACE_ORIGIN = "https://www.hustlyspace.com";
const defaultChallenges: Partial<Record<CompetitionType, string>> = {
  hackathon: "campus-room-pilot",
};

/** Resolve navigation against the caller's validated canonical catalog. */
export function resolveHustlyspaceNavigation(
  query: Parameters<typeof parseHustlyspaceMetadata>[0],
  catalog: readonly Pick<Challenge, "id">[],
) {
  const parsed = parseHustlyspaceMetadata(query);
  if (parsed.status !== "valid") {
    return { ...parsed, selectedChallengeId: null, returnHref: null };
  }

  const { metadata } = parsed;
  const candidateId = metadata.challengeId ?? defaultChallenges[metadata.competitionType];
  const selectedChallengeId = catalog.find(({ id }) => id === candidateId)?.id ?? null;
  const returnHref = metadata.competitionShortCode
    ? `${HUSTLYSPACE_ORIGIN}/c/${encodeURIComponent(metadata.competitionShortCode)}`
    : null;

  return { ...parsed, selectedChallengeId, returnHref };
}
