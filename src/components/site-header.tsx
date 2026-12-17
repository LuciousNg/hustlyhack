"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/arena", label: "Arena" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)]">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-11 w-fit items-center rounded-md px-1 font-semibold tracking-tight text-[var(--arena-text-primary)] transition-colors duration-150 hover:text-[var(--arena-accent-primary)]"
        >
          HUSTLY SHADOW-ARENA
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? "bg-[var(--arena-accent-primary-soft)] text-[var(--arena-accent-primary)]"
                    : "text-[var(--arena-text-secondary)] hover:bg-[var(--arena-bg-subtle)] hover:text-[var(--arena-text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
