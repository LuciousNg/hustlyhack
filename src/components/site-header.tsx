import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Link href="/" className="w-fit py-2 font-semibold">
          HUSTLY SHADOW-ARENA
        </Link>
        <nav aria-label="Main navigation" className="flex gap-2">
          <Link href="/" className="rounded px-4 py-3 hover:bg-slate-100">
            Home
          </Link>
          <Link href="/arena" className="rounded px-4 py-3 hover:bg-slate-100">
            Arena
          </Link>
        </nav>
      </div>
    </header>
  );
}
