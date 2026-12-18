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
              className="arena-press inline-flex min-h-11 items-center rounded-lg arena-primary px-4 py-2.5 text-sm font-medium"
              data-refract="1"
              data-refract-bezel-width="0.14"
              data-refract-bezel-depth="0.038"
              data-refract-aberration="0.14"
              data-refract-blur="5"
            >
              Return to Arena catalog
            </Link>
          }
        />
      </Card>
    </section>
  );
}
