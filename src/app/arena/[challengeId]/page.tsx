import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChallengeDetailView } from "@/features/arena/challenge-detail-view";
import { getChallengeById } from "@/features/arena/challenges";

interface ChallengeDetailPageProps {
  params: Promise<{ challengeId: string }>;
}

export async function generateMetadata({
  params,
}: ChallengeDetailPageProps): Promise<Metadata> {
  const { challengeId } = await params;
  const challenge = getChallengeById(challengeId);

  if (!challenge) {
    return { title: "Challenge Not Found" };
  }

  return {
    title: challenge.title,
    description: challenge.summary,
  };
}

export default async function ChallengeDetailPage({
  params,
}: ChallengeDetailPageProps) {
  const { challengeId } = await params;
  const challenge = getChallengeById(challengeId);

  if (!challenge) {
    notFound();
  }

  return <ChallengeDetailView challenge={challenge} />;
}
