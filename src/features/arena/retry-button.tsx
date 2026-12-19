"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

export function RetryButton({ retryAt, onRetry }: { retryAt: number; onRetry: () => void }) {
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [waiting]);
  return <Button variant="secondary" label={waiting ? `Retry in ${seconds}s` : "Retry"} isDisabled={waiting} onClick={onRetry} />;
}
