"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "./button";

export interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
}: ErrorStateProps) {
  return (
    <div role="alert">
      <Banner
        status="error"
        container="card"
        title={title}
        description={message}
        endContent={
          onRetry ? (
            <Button
              label={retryLabel}
              variant="secondary"
              size="sm"
              onClick={onRetry}
            />
          ) : undefined
        }
      />
    </div>
  );
}
