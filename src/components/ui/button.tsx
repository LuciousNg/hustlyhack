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
      ? "arena-primary arena-liquid-btn border-transparent"
      : variant === "secondary"
        ? "arena-secondary arena-liquid-btn"
        : variant === "destructive"
          ? "arena-destructive arena-liquid-btn"
          : "arena-ghost arena-liquid-btn";

  const refractProps =
    variant === "ghost"
      ? {}
      : {
          "data-refract": "1",
          "data-refract-bezel-width": "0.14",
          "data-refract-bezel-depth": "0.038",
          "data-refract-aberration": "0.14",
          "data-refract-blur": variant === "primary" ? "5" : "7",
        };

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
      {...refractProps}
    />
  );
}
