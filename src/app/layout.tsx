import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArenaThemeProvider } from "@/components/arena-theme-provider";
import { OceanBackdrop } from "@/components/ocean-backdrop";
import { SiteHeader } from "@/components/site-header";

export const runtime = "nodejs";

export const metadata: Metadata = {
  title: {
    default: "HUSTLY SHADOW-ARENA | AI War Room",
    template: "%s | HUSTLY SHADOW-ARENA",
  },
  other: { "page-type": "software", "site-kind": "software" },
  description:
    "Practice a contest challenge, defend your work and learn from AI-assisted feedback.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-type="software">
      <body className="min-h-dvh flex flex-col">
        <OceanBackdrop />
        <ArenaThemeProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <SiteHeader />
          <main
            id="main-content"
            tabIndex={-1}
            className="relative z-[1] mx-auto w-full max-w-[82rem] flex-1 px-5 py-6 text-[var(--arena-text-primary)] sm:px-8 sm:py-10 lg:px-16 has-[.arena-home]:flex has-[.arena-home]:py-0"
          >
            {children}
          </main>
          <footer className="relative z-[1] border-t border-[var(--arena-border-subtle)]">
            <p className="mx-auto w-full max-w-[82rem] px-5 py-5 text-sm text-[var(--arena-text-muted)] sm:px-8 lg:px-16">
              An independent HACK@HUSTLY 2026 proposal. No official integration or endorsement is claimed.
            </p>
          </footer>
        </ArenaThemeProvider>
      </body>
    </html>
  );
}
