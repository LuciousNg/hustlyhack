import { Card as AstryxCard } from "@astryxdesign/core/Card";
import type { ReactNode } from "react";

export type CardElevation = "none" | "low" | "med" | "high";

export interface CardProps {
  children: ReactNode;
  elevation?: CardElevation;
  variant?: "default" | "subtle";
  className?: string;
}

export function Card({
  children,
  elevation = "none",
  variant = "default",
  className,
}: CardProps) {
  const surfaceClass =
    variant === "subtle"
      ? "bg-[var(--arena-bg-subtle)] border-[var(--arena-border-subtle)] arena-surface-card"
      : "bg-[var(--arena-bg-surface)] border-[var(--arena-border-subtle)] arena-surface-card";

  return (
    <AstryxCard
      elevation={elevation}
      className={`${surfaceClass} ${className ?? ""}`.trim()}
      data-refract="rim"
      data-refract-bezel-width="0.035"
      data-refract-bezel-depth="0.055"
      data-refract-aberration="0.18"
      data-refract-blur="14"
    >
      {children}
    </AstryxCard>
  );
}
