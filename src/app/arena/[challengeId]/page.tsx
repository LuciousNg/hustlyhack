import { ChallengeResource } from "@/features/arena/challenge-resource";

export default async function ChallengeDetailPage({ params }: { params: Promise<{ challengeId: string }> }) {
  const { challengeId } = await params;
  return <ChallengeResource key={challengeId} id={challengeId} />;
}
