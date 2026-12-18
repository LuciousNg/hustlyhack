import { Badge as AstryxBadge } from "@astryxdesign/core/Badge";
import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "error"
  | "investor"
  | "skeptic"
  | "technical";

export interface BadgeProps {
  label: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONE_STYLES: Record<Exclude<BadgeTone, "neutral" | "info" | "success" | "warning" | "error">, string> = {
  investor:
    "border-[var(--arena-judge-investor-border)] bg-[var(--arena-judge-investor-bg)] text-[var(--arena-judge-investor-fg)]",
  skeptic:
    "border-[var(--arena-judge-skeptic-border)] bg-[var(--arena-judge-skeptic-bg)] text-[var(--arena-judge-skeptic-fg)]",
  technical:
    "border-[var(--arena-judge-tech-border)] bg-[var(--arena-judge-tech-bg)] text-[var(--arena-judge-tech-fg)]",
};

const ASTRYX_VARIANTS: Record<"neutral" | "info" | "success" | "warning" | "error", "neutral" | "info" | "success" | "warning" | "error"> = {
  neutral: "neutral",
  info: "info",
  success: "success",
  warning: "warning",
  error: "error",
};

export function Badge({ label, tone = "neutral", className }: BadgeProps) {
  if (tone === "investor" || tone === "skeptic" || tone === "technical") {
    return (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_STYLES[tone]} ${className ?? ""}`.trim()}
      >
        {label}
      </span>
    );
  }

  return <AstryxBadge label={label} variant={ASTRYX_VARIANTS[tone]} />;
}
