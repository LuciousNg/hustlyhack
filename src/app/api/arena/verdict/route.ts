import { evaluatePracticeSession } from "@/lib/evaluation";
import { handleVerdict } from "./handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleVerdict(request, evaluatePracticeSession);
}
