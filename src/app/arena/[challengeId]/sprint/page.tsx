import { notFound } from "next/navigation";
import { getChallengeById } from "@/features/arena/challenges";
import { SprintWorkspace } from "@/features/arena/sprint-workspace";

export const metadata = { title: "Solo Sprint" };

export default async function SprintPage({
  params,
}: {
  params: Promise<{ challengeId: string }>;
}) {
  const { challengeId } = await params;
  const challenge = getChallengeById(challengeId);
  if (!challenge) notFound();

  return <SprintWorkspace key={challenge.id} challenge={challenge} />;
}
