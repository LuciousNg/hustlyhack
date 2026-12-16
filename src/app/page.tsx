import Link from "next/link";

export default function HomePage() {
  return (
    <section aria-labelledby="home-heading" className="max-w-2xl space-y-6">
      <p className="text-sm text-slate-600">AI War Room · Application scaffold</p>
      <h1 id="home-heading" className="text-3xl leading-tight font-semibold sm:text-5xl">
        Prepare to defend your work.
      </h1>
      <p className="text-lg leading-relaxed text-slate-700">
        HUSTLY SHADOW-ARENA is a planned rehearsal space for students preparing for competitions.
        Work independently, face questions about your submission and identify what to improve.
      </p>
      <p className="leading-relaxed text-slate-600">
        This initial shell provides navigation only. Challenges, timed practice, AI questions and
        scorecards are not implemented yet.
      </p>
      <Link href="/arena" className="inline-flex min-h-11 items-center rounded bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700">
        Open Arena
      </Link>
    </section>
  );
}
