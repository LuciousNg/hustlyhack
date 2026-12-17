import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArenaThemeProvider } from "@/components/arena-theme-provider";
import { SiteHeader } from "@/components/site-header";

export const runtime = "nodejs";

export const metadata: Metadata = {
  title: {
    default: "HUSTLY SHADOW-ARENA | AI War Room",
    template: "%s | HUSTLY SHADOW-ARENA",
  },
  description:
    "Practice a contest challenge, defend your work and learn from AI-assisted feedback.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col">
        <ArenaThemeProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <SiteHeader />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-5xl flex-1 px-5 py-6 text-[var(--arena-text-primary)] sm:px-8 sm:py-10 has-[.arena-home]:flex has-[.arena-home]:max-w-[74rem] has-[.arena-home]:py-0"
          >
            {children}
          </main>
          <footer className="border-t border-[var(--arena-border-subtle)]">
            <p className="mx-auto w-full max-w-[74rem] px-5 py-5 text-sm text-[var(--arena-text-muted)] sm:px-8">
              An independent HACK@HUSTLY 2026 proposal. No official integration or endorsement is claimed.
            </p>
          </footer>
        </ArenaThemeProvider>
      </body>
    </html>
  );
}
