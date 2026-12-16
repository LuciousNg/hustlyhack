import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Arena" };

export default function ArenaPage() {
  return (
    <section aria-labelledby="arena-heading" className="max-w-2xl space-y-6">
      <h1 id="arena-heading" className="text-3xl font-semibold sm:text-4xl">Arena</h1>
      <p className="text-lg leading-relaxed text-slate-700">
        The rehearsal workspace starts here.
      </p>
      <div className="rounded border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-xl font-semibold">No challenges available yet</h2>
        <p className="mt-3 leading-relaxed text-slate-600">
          Challenge content and practice sessions will be added in a later phase.
          This scaffold does not run AI or generate feedback.
        </p>
      </div>
      <Link href="/" className="inline-flex min-h-11 items-center rounded px-1 py-3 font-medium underline underline-offset-4">
        Return home
      </Link>
    </section>
  );
}
