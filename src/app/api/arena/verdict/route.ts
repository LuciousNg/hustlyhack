import { evaluatePracticeSession } from "@/lib/evaluation";
import { protectArenaRequest } from "../protected-route";
import { handleVerdict } from "./handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  return protectArenaRequest("verdict", (generate) => handleVerdict(request, evaluatePracticeSession, generate));
}
