import { ERROR_STATUS, type ApiErrorResponse } from "@/contracts/arena-api";
import type { OutputDiagnostic } from "./output-diagnostics";

const cases = {
  configuration: { code: "AI_UNAVAILABLE", message: "AI service is not configured." },
  credentials: { code: "AI_UNAVAILABLE", message: "AI service authorization failed." },
  unavailable: { code: "AI_UNAVAILABLE", message: "AI service is temporarily unavailable." },
  rateLimit: { code: "RATE_LIMITED", message: "AI service rate limit reached. Try again later." },
  timeout: { code: "AI_TIMEOUT", message: "AI service did not respond in time." },
  output: { code: "AI_OUTPUT_INVALID", message: "AI service returned invalid structured output." },
  request: { code: "INTERNAL_ERROR", message: "AI generation request could not be prepared." },
} as const satisfies Record<string, ApiErrorResponse["error"]>;

export type AiFailure = keyof typeof cases;

export class AiProviderError extends Error {
  readonly code: (typeof cases)[AiFailure]["code"];
  readonly status: (typeof ERROR_STATUS)[AiProviderError["code"]];

  constructor(failure: AiFailure, readonly outputValidation?: readonly OutputDiagnostic[]) {
    const { code, message } = cases[failure];
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.status = ERROR_STATUS[code];
  }

  toResponseBody(): ApiErrorResponse {
    return { error: { code: this.code, message: this.message } };
  }
}
