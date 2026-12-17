# HUSTLY SHADOW-ARENA — Design System

## 1. Visual Direction & Product Principles

HUSTLY SHADOW-ARENA is a **focused contest rehearsal workspace** for students preparing for HACK@HUSTLY 2026. The visual direction prioritizes clarity, editorial restraint, and evidence-oriented structure—avoiding esports/gaming neon tropes, decorative clutter, or generic AI chat templates.

Core principles (guided by `ui-ux-pro-max` and `AGENTS.md` §4.1):
- **Content-first hierarchy:** Challenge briefs, submission drafts, judge questions, and rubric evidence take visual priority over chrome.
- **Single coordinated token system:** Built on `@astryxdesign/core` + `@astryxdesign/theme-neutral` prebuilt CSS and semantic tokens, layered cleanly with Tailwind CSS v4.
- **Distinct judge identities without visual noise:** Three judge personas use restrained, high-contrast semantic accents paired with explicit text labels (never color alone).
- **Accessible by default:** WCAG 2.1/2.2 AA contrast (`>= 4.5:1` for normal text, `>= 3:1` for non-text UI), `>= 44x44px` touch targets on interactive controls, keyboard-first focus rings, and `prefers-reduced-motion` support.

---

## 2. Component Library & CSS Layer Architecture

- **UI Primitive Layer:** `@astryxdesign/core@0.7.27` + `@astryxdesign/theme-neutral@0.7.27` (prebuilt CSS + React 19.3.1 compatible primitives, no StyleX build compiler plugin required).
- **Layout & Utility Layer:** Tailwind CSS v4 (`@tailwindcss/postcss@4.3.5`) for page layout, responsive grids, and local spacing.
- **Cascade Layer Order (`src/app/globals.css`):**
  ```css
  @layer reset, theme, base, astryx-base, astryx-theme, components, utilities;
  ```
  Declaring `@layer` before `@import "tailwindcss"` and the Astryx stylesheets guarantees that Astryx resets stay lowest, Astryx component/theme styles sit in the middle, and Tailwind utility overrides remain predictable.

---

## 3. Color Palette & Semantic Tokens

### 3.1 Core Surface, Text, Border & Accent Tokens

All colors are defined as CSS custom properties in `src/app/globals.css` (`:root`) and paired with Astryx's neutral theme tokens.

| Token | Value | Role | Contrast Notes |
| --- | --- | --- | --- |
| `--arena-bg-canvas` | `#f8fafc` | Page canvas background | Base light surface |
| `--arena-bg-surface` | `#ffffff` | Primary card / workspace surface | Clean reading surface |
| `--arena-bg-subtle` | `#f1f5f9` | Secondary / empty-state / inset surface | Subtle separation |
| `--arena-text-primary` | `#0f172a` | Headings & primary body copy | ~17.4:1 on `#ffffff` |
| `--arena-text-secondary` | `#475569` | Supporting descriptions & metadata | ~7.6:1 on `#ffffff`, ~6.9:1 on `#f1f5f9` |
| `--arena-text-muted` | `#64748b` | Captions & non-critical hints (large/bold or paired) | ~4.8:1 on `#ffffff` |
| `--arena-border-subtle` | `#e2e8f0` | Hairline dividers & card borders | Non-text UI boundary |
| `--arena-border-strong` | `#cbd5e1` | Interactive control & input borders | Clear input affordance |
| `--arena-accent-primary` | `#1d4ed8` | Primary interactive accent & focus ring | ~6.7:1 with `#ffffff` text |
| `--arena-accent-primary-hover` | `#1e40af` | Primary hover state | ~8.7:1 with `#ffffff` text |
| `--arena-accent-primary-soft` | `#eff6ff` | Active nav / info tint background | Pairs with `#1e40af` (~8.0:1) |

### 3.2 Status Tokens (with mandatory icon/text pairing)

| Status | Foreground (`--arena-status-*-fg`) | Background (`--arena-status-*-bg`) | Border (`--arena-status-*-border`) | Contrast (fg on bg) |
| --- | --- | --- | --- | --- |
| Info / Simulated | `#1e40af` | `#eff6ff` | `#bfdbfe` | ~8.0:1 |
| Success | `#166534` | `#f0fdf4` | `#bbf7d0` | ~6.8:1 |
| Warning | `#92400e` | `#fffbeb` | `#fde68a` | ~6.9:1 |
| Error / Critical | `#991b1b` | `#fef2f2` | `#fecaca` | ~7.9:1 |

### 3.3 Judge Persona Accents (AI War Room)

Each judge persona has a dedicated semantic token triad so questions, badges, and transcript highlights remain distinguishable at a glance while meeting `>= 4.5:1` contrast:

| Persona | Focus | Foreground Token | Value | Soft Bg Token | Value | Border Token | Value | Contrast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Investor** | Market viability, ROI, user adoption | `--arena-judge-investor-fg` | `#9a3412` | `--arena-judge-investor-bg` | `#fff7ed` | `--arena-judge-investor-border` | `#fed7aa` | ~6.7:1 |
| **Skeptic** | Edge cases, risks, counter-evidence | `--arena-judge-skeptic-fg` | `#9f1239` | `--arena-judge-skeptic-bg` | `#fff1f2` | `--arena-judge-skeptic-border` | `#fecdd3` | ~7.4:1 |
| **Technical Judge** | Architecture, feasibility, execution | `--arena-judge-tech-fg` | `#1e40af` | `--arena-judge-tech-bg` | `#eff6ff` | `--arena-judge-tech-border` | `#bfdbfe` | ~8.0:1 |

---

## 4. Typography & Numeric Discipline

- **Primary Sans Stack (`--arena-font-sans`):** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (zero network font blocking, instant render, zero CLS).
- **Monospace Stack (`--arena-font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace` (timers, structured IDs, code snippets).
- **Type Scale:**
  - Page Display (`h1`): `1.875rem` (`30px`) mobile → `2.5rem` (`40px`) desktop, `line-height: 1.15`, `font-weight: 600`, `letter-spacing: -0.02em`.
  - Section Heading (`h2`): `1.25rem` (`20px`) → `1.5rem` (`24px`), `line-height: 1.3`, `font-weight: 600`.
  - Card / Group Title (`h3`): `1.0625rem` (`17px`), `line-height: 1.4`, `font-weight: 600`.
  - Body Copy: `1rem` (`16px`) minimum for readable prose and form inputs (prevents mobile iOS zoom), `line-height: 1.6`, measure capped at `65ch–72ch`.
  - Supporting / Meta: `0.875rem` (`14px`), `line-height: 1.5`.
- **Tabular Figures (`.tabular-nums` / `--arena-font-numeric`):**
  Applied to all countdown timers, rubric weights, criterion scores, word counts, and session timestamps (`font-variant-numeric: tabular-nums`) to prevent horizontal jitter during updates.

---

## 5. Spacing, Radius & Elevation

- **Spacing Grid:** 4px base (`4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px`). Interactive controls maintain at least `8px` (`0.5rem`) separation to prevent mis-taps.
- **Container & Breakpoints:**
  - Max content width: `64rem` (`1024px`, `max-w-5xl`), centered with responsive horizontal gutters (`1.25rem` / `20px` on `375px` mobile, `2rem` / `32px` on `sm:` `>= 640px`).
  - Breakpoints: `375px` (narrow mobile baseline), `640px` (`sm`), `768px` (`md`), `1024px` (`lg`), `1280px` (`xl`).
  - `overflow-x: clip` on `html` and `body` to guarantee zero horizontal scroll without breaking sticky positioning.
- **Border Radius:**
  - `--arena-radius-sm`: `0.375rem` (`6px`) — badges, small controls
  - `--arena-radius-md`: `0.5rem` (`8px`) — buttons, inputs, textareas
  - `--arena-radius-lg`: `0.75rem` (`12px`) — cards, dialogs, callouts
  - `--arena-radius-full`: `9999px` — status pills
- **Shadows (Elevation):**
  - `--arena-shadow-sm`: `0 1px 2px 0 rgb(15 23 42 / 0.05)`
  - `--arena-shadow-md`: `0 4px 12px -2px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.04)`
  - `--arena-shadow-lg`: `0 16px 32px -8px rgb(15 23 42 / 0.14), 0 4px 12px -4px rgb(15 23 42 / 0.06)`

---

## 6. Interactive States, Motion & Accessibility

- **Touch Targets:** All buttons, links in navigation/headers, and close triggers enforce `min-height: 44px` (`min-h-11`) and `min-width: 44px` where icon-only.
- **Focus Ring:** Every interactive element uses `:focus-visible` with a `3px` solid `#1d4ed8` outline and `3px` offset (`outline: 3px solid var(--arena-focus-ring); outline-offset: 3px;`), appearing immediately on keyboard navigation.
- **Hover / Active / Disabled / Loading:**
  - Hover transitions color/background/border only (`150ms cubic-bezier(0.2, 0, 0, 1)`). Never `transition: all` or layout-shifting transforms.
  - Disabled controls use semantic `disabled` / `aria-disabled`, `opacity: 0.55`, and `cursor: not-allowed`.
  - Loading states use Astryx `Spinner` / `Skeleton` or `isLoading` button state with `aria-live="polite"` status text.
- **Reduced Motion:**
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```
- **Landmarks & Skip Navigation:** Root layout provides a keyboard-accessible **Skip to content** link (`#main-content`), `<header>`, `<nav aria-label="Main navigation">`, `<main id="main-content" tabIndex={-1}>`, and `<footer>`.
