import { validateChallengeId } from "./arena-validation";

export const COMPETITION_TYPES = ["hackathon", "case-competition", "pitch-startup", "debate-mun", "research-paper"] as const;
export const INTEGRATION_LANGUAGES = ["vi", "en"] as const;
export const INTEGRATION_THEMES = ["system", "light", "dark"] as const;

export type CompetitionType = (typeof COMPETITION_TYPES)[number];

export interface HustlyspaceMetadata {
  source: "hustlyspace";
  competitionRef: string;
  competitionType: CompetitionType;
  challengeId?: string;
  competitionShortCode?: string;
  lang?: (typeof INTEGRATION_LANGUAGES)[number];
  theme?: (typeof INTEGRATION_THEMES)[number];
}

type MetadataResult =
  | { status: "absent" | "invalid" }
  | { status: "valid"; metadata: HustlyspaceMetadata };

const metadataKeys = ["source", "competitionRef", "competitionType", "challengeId", "competitionShortCode", "lang", "theme"] as const;
const navigationId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

function allowed<T extends string>(values: readonly T[], value: string): value is T {
  return values.some((entry) => entry === value);
}

/** Accept decoded query parameters from browsers or a Next.js server caller. */
export function parseHustlyspaceMetadata(query: Pick<URLSearchParams, "getAll">): MetadataResult {
  const values = metadataKeys.map((key) => query.getAll(key));
  if (values.every((entries) => entries.length === 0)) return { status: "absent" };
  if (values.some((entries) => entries.length > 1)) return { status: "invalid" };

  const [[source], [competitionRef], [competitionType], [challengeId], [competitionShortCode], [lang], [theme]] = values;
  if (source !== "hustlyspace" || !competitionRef || !navigationId.test(competitionRef) || !allowed(COMPETITION_TYPES, competitionType) ||
      (challengeId !== undefined && !validateChallengeId(challengeId).ok) ||
      (competitionShortCode !== undefined && !navigationId.test(competitionShortCode)) ||
      (lang !== undefined && !allowed(INTEGRATION_LANGUAGES, lang)) ||
      (theme !== undefined && !allowed(INTEGRATION_THEMES, theme))) {
    return { status: "invalid" };
  }

  return { status: "valid", metadata: { source, competitionRef, competitionType, challengeId, competitionShortCode, lang, theme } };
}
