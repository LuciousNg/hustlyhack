"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/arena", label: "Arena" },
] as const;

export function SiteHeader() {
  const pathname = usePathname() ?? "";

  return (
    <header className="border-b border-[var(--arena-border-subtle)] bg-[var(--arena-bg-canvas)] text-[var(--arena-text-primary)]">
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-8 sm:py-3.5 lg:px-16">
        <Link
          href="/"
          className="arena-nav-link inline-flex min-h-11 items-center gap-2 rounded-md text-xs font-bold tracking-tight hover:text-[var(--arena-accent-primary)] sm:gap-3 sm:text-base"
        >
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6 text-[var(--arena-accent-primary)] sm:size-8" fill="currentColor">
            <path d="M2 24 14 3h7L9 24zm10 4L24 7l6 10-3.5 6-2.5-4-5 9z" />
          </svg>
          HUSTLY SHADOW-ARENA
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || (item.href === "/arena" && pathname.startsWith("/arena/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? (pathname === item.href ? "page" : "location") : undefined}
                className={`arena-nav-link inline-flex min-h-11 items-center rounded-sm px-2 py-2 text-sm font-medium sm:px-4 ${
                  isActive
                    ? "text-[var(--arena-accent-primary)] underline decoration-2 underline-offset-8"
                    : "text-[var(--arena-text-secondary)] hover:text-[var(--arena-text-primary)]"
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
