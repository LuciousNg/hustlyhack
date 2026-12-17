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
    "A student contest rehearsal prototype. Practice independently, defend your work and learn from AI-assisted feedback. UI foundation only.",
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
            className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-8 sm:py-16"
          >
            {children}
          </main>
          <footer className="border-t border-[var(--arena-border-subtle)] bg-[var(--arena-bg-surface)]">
            <div className="mx-auto w-full max-w-5xl px-5 py-6 text-sm text-[var(--arena-text-secondary)] sm:px-8">
              An independent HACK@HUSTLY 2026 proposal. No official integration or endorsement is claimed.
            </div>
          </footer>
        </ArenaThemeProvider>
      </body>
    </html>
  );
}
