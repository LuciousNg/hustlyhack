"use client";

import { Dialog as AstryxDialog, DialogHeader } from "@astryxdesign/core/Dialog";
import type { ReactNode } from "react";

export interface DialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  width?: number | string;
  purpose?: "required" | "form" | "info";
}

export function Dialog({
  isOpen,
  onOpenChange,
  title,
  subtitle,
  children,
  width = 520,
  purpose = "info",
}: DialogProps) {
  return (
    <AstryxDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={width}
      purpose={purpose}
    >
      <DialogHeader
        title={title}
        subtitle={subtitle}
        onOpenChange={onOpenChange}
        hasDivider
      />
      <div className="pt-4">{children}</div>
    </AstryxDialog>
  );
}
