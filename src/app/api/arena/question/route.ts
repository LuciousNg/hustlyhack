import { createAiProvider } from "@/lib/ai";
import { protectArenaRequest } from "../protected-route";
import { handleQuestion } from "./handler";

export const runtime = "nodejs";
export const maxDuration = 120;

export function POST(request: Request) {
  return protectArenaRequest("question", (generate, requestId) => handleQuestion(request, (mockQuestion) => {
    if (process.env.AI_MODE === "mock") return createAiProvider({ mock: { output: mockQuestion() } });
    return createAiProvider();
  }, generate, requestId));
}
