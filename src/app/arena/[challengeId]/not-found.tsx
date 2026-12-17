import Link from "next/link";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Card } from "@/components/ui";

export default function ChallengeNotFound() {
  return (
    <section aria-label="Challenge not found" className="mx-auto max-w-2xl">
      <Card variant="subtle" className="p-8">
        <EmptyState
          headingLevel={1}
          title="Challenge not found"
          description="The requested practice challenge does not exist or is no longer available in this catalog."
          actions={
            <Link
              href="/arena"
              className="inline-flex min-h-11 items-center rounded-lg bg-[var(--arena-accent-primary)] px-4 py-2.5 text-sm font-medium text-[var(--arena-on-accent)] transition-colors duration-150 hover:bg-[var(--arena-accent-primary-hover)]"
            >
              Return to Arena catalog
            </Link>
          }
        />
      </Card>
    </section>
  );
}
