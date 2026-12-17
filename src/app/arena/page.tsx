import type { Metadata } from "next";
import Link from "next/link";
import { ArenaPreviewDialog } from "@/components/arena-preview-dialog";
import { Badge, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Arena" };

export default function ArenaPage() {
  return (
    <section aria-labelledby="arena-heading" className="max-w-3xl space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label="Workspace" tone="neutral" />
          <Badge label="Empty state" tone="warning" />
        </div>
        <h1
          id="arena-heading"
          className="text-3xl font-semibold tracking-tight text-[var(--arena-text-primary)] sm:text-4xl"
        >
          Arena
        </h1>
        <p className="text-lg leading-relaxed text-[var(--arena-text-secondary)]">
          The rehearsal workspace starts here.
        </p>
      </div>

      <Card variant="subtle" className="p-6">
        <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
          No challenges available yet
        </h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-[var(--arena-text-secondary)]">
          Challenge content and practice sessions will be added in a later phase.
          This scaffold does not run AI or generate feedback.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <ArenaPreviewDialog />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--arena-accent-primary)] underline underline-offset-4 transition-colors duration-150 hover:text-[var(--arena-accent-primary-hover)]"
          >
            Return home
          </Link>
        </div>
      </Card>
    </section>
  );
}
