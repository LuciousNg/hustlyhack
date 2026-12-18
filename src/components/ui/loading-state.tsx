"use client";

import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Spinner } from "@astryxdesign/core/Spinner";

export interface LoadingStateProps {
  label?: string;
  detail?: string;
  showSkeleton?: boolean;
}

export function LoadingState({
  label = "Loading workspace",
  detail,
  showSkeleton = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)] p-6"
    >
      <div className="flex items-center gap-3">
        <Spinner size="md" aria-label={label} />
        <div>
          <p className="font-medium text-[var(--arena-text-primary)]">{label}</p>
          {detail ? (
            <p className="mt-0.5 text-sm text-[var(--arena-text-secondary)]">
              {detail}
            </p>
          ) : null}
        </div>
      </div>
      {showSkeleton ? (
        <div className="mt-4 space-y-2.5" aria-hidden="true">
          <Skeleton width="75%" height={16} radius={1} />
          <Skeleton width="90%" height={16} radius={1} />
          <Skeleton width="55%" height={16} radius={1} />
        </div>
      ) : null}
    </div>
  );
}
