import { evaluatePracticeSession } from "@/lib/evaluation";
import { protectArenaRequest } from "../protected-route";
import { handleVerdict } from "./handler";

export const runtime = "nodejs";
export const maxDuration = 120;

export function POST(request: Request) {
  return protectArenaRequest("verdict", (generate, requestId) => handleVerdict(request, evaluatePracticeSession, generate, requestId));
}
