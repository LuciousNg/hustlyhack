"use client";

import { Button as AstryxButton } from "@astryxdesign/core/Button";
import type { MouseEventHandler } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  type?: "button" | "submit" | "reset";
  isLoading?: boolean;
  isDisabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  href?: string;
  ariaLabel?: string;
  className?: string;
}

export function Button({
  label,
  variant = "primary",
  size = "md",
  type = "button",
  isLoading = false,
  isDisabled = false,
  onClick,
  href,
  ariaLabel,
  className,
}: ButtonProps) {
  const variantClass =
    variant === "primary"
      ? "bg-[var(--arena-accent-primary)] text-[var(--arena-on-accent)] border-transparent hover:bg-[var(--arena-accent-primary-hover)]"
      : "";

  return (
    <AstryxButton
      label={label}
      variant={variant}
      size={size}
      type={type}
      isLoading={isLoading}
      isDisabled={isDisabled}
      onClick={onClick}
      href={href}
      aria-label={ariaLabel}
      className={`min-h-11 ${variantClass} ${className ?? ""}`.trim()}
    />
  );
}
