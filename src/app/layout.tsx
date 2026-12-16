import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const runtime = "nodejs";

export const metadata: Metadata = {
  title: {
    default: "HUSTLY SHADOW-ARENA | AI War Room",
    template: "%s | HUSTLY SHADOW-ARENA",
  },
  description:
    "A student contest rehearsal prototype. Practice independently, defend your work and learn from AI-assisted feedback. Application scaffold only.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8 sm:py-20">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-5xl border-t border-slate-200 px-5 py-6 text-sm text-slate-600 sm:px-8">
          An independent HACK@HUSTLY 2026 proposal. No official integration or endorsement is claimed.
        </footer>
      </body>
    </html>
  );
}
