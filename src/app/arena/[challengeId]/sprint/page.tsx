import { notFound } from "next/navigation";
import { arenaChallenge } from "@/features/arena/arena-catalog";
import { SprintWorkspace } from "@/features/arena/sprint-workspace";

export const metadata = { title: "Solo Sprint" };

export default async function SprintPage({
  params,
}: {
  params: Promise<{ challengeId: string }>;
}) {
  const { challengeId } = await params;
  const challenge = arenaChallenge(challengeId);
  if (!challenge) notFound();

  return <SprintWorkspace key={challenge.id} challenge={challenge} />;
}
