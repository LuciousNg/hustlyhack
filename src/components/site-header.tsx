"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/arena", label: "Arena" },
] as const;

export function SiteHeader() {
  const pathname = usePathname() ?? "";
  const isArena = pathname === "/arena" || pathname.startsWith("/arena/");

  return (
    <div className="relative z-40 w-full px-3 pt-3 sm:px-5 lg:px-6">
      <header
        className="arena-glass arena-glass-text arena-floating-nav flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-[var(--arena-text-primary)] sm:px-6 sm:py-2.5"
        data-refract="1"
        data-refract-bezel="9"
        data-refract-bezel-depth="0.06"
        data-refract-aberration="0.16"
        data-refract-blur="14"
      >
        <Link
          href="/"
          className="arena-nav-link inline-flex min-h-11 items-center gap-2 rounded-md text-xs font-bold tracking-tight hover:text-[var(--arena-accent-primary)] sm:gap-3 sm:text-base"
        >
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6 text-[var(--arena-accent-primary)] sm:size-8" fill="currentColor">
            <path d="M2 24 14 3h7L9 24zm10 4L24 7l6 10-3.5 6-2.5-4-5 9z" />
          </svg>
          HUSTLY SHADOW-ARENA
        </Link>
        <nav aria-label="Main navigation" className="arena-nav" data-active={isArena ? "arena" : "home"}>
          <span
            aria-hidden="true"
            className="arena-lens-thumb"
            data-refract="1"
            data-refract-bezel="9"
            data-refract-bezel-depth="0.065"
            data-refract-aberration="0.18"
            data-refract-blur="2"
          />
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || (item.href === "/arena" && pathname.startsWith("/arena/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? (pathname === item.href ? "page" : "location") : undefined}
                className={`arena-nav-link inline-flex min-h-11 items-center rounded-sm px-2 py-2 text-sm font-medium sm:px-4 ${
                  isActive
                    ? "text-[var(--arena-text-primary)]"
                    : "text-[var(--arena-text-secondary)] hover:text-[var(--arena-text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
    </div>
  );
}
