"use client";

import { useState } from "react";
import { Badge, Button, Dialog } from "@/components/ui";

export function ArenaPreviewDialog() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        label="How rehearsal works"
        variant="secondary"
        onClick={() => setIsOpen(true)}
      />
      <Dialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title="Rehearsal Flow Overview"
        subtitle="Planned 5-stage practice loop (not active yet)"
      >
        <div className="space-y-4 text-sm leading-relaxed text-[var(--arena-text-secondary)]">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <strong className="text-[var(--arena-text-primary)]">Challenge Brief:</strong>{" "}
              Review the prompt, constraints, and weighted reference rubric.
            </li>
            <li>
              <strong className="text-[var(--arena-text-primary)]">Solo Sprint:</strong>{" "}
              Draft your written response independently before entering the War Room.
            </li>
            <li>
              <strong className="text-[var(--arena-text-primary)]">AI War Room:</strong>{" "}
              Answer evidence-grounded questions and follow-ups from three judge perspectives.
            </li>
            <li>
              <strong className="text-[var(--arena-text-primary)]">Final Verdict:</strong>{" "}
              Inspect criterion-level feedback, limitations, and prioritized next actions.
            </li>
          </ol>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--arena-border-subtle)] pt-3">
            <Badge label="AI-assisted practice only" tone="info" />
            <span className="text-xs text-[var(--arena-text-muted)]">
              Not an official contest result.
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
}
