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

Use one dark theme across the app, modeled on Hallmark's dark-instrument discipline ("depth is lightness, never spotlight or bloom"): a deep midnight-slate canvas to every edge, stepped upward in clean lightness tiers without radial halos or glow on workflow screens (`/arena`, Detail, Solo Sprint, War Room, Final Verdict). The public entry page (`/`) adds a scoped, masked architectural grid (`.arena-home-ground`) cleared behind the hero headline so visual depth never leaks into practice screens. Pair the neutral Astryx provider in dark mode with `color-scheme: dark` regardless of OS preference. Define colors in `src/app/globals.css` and reference semantic tokens in components.

### Surfaces and controls

| Token | Value | Use |
| --- | --- | --- |
| `--arena-bg-canvas` | `#090e18` | Page canvas (`oklch(14% 0.032 258)`) |
| `--arena-bg-surface` | `#111a2b` | Workspace and preview (`+4.5%` lightness) |
| `--arena-bg-subtle` | `#19253b` | Raised surface (`+4.5%` lightness) |
| `--arena-text-primary` | `#f1f5fa` | Headings and body, >13:1 on raised surface |
| `--arena-text-secondary` | `#afbed0` | Supporting copy, >7.5:1 on raised surface |
| `--arena-text-muted` | `#98aabe` | Hints and captions, >6:1 on raised surface |
| `--arena-border-subtle` | `#26344c` | Hairline dividers and card boundaries |
| `--arena-border-strong` | `#687f99` | Control boundaries, 3.74:1 on the raised surface |
| `--arena-accent-primary` | `#92bcff` | Links and primary fills, 7.99:1 on the raised surface |
| `--arena-accent-primary-hover` | `#b8d4ff` | Primary hover |
| `--arena-accent-primary-soft` | `#203858` | Selected background |
| `--arena-focus-ring` | `#aad4ff` | Keyboard outline, 9.98:1 on the raised surface |
| `--arena-on-accent` | `#0b192c` | Text on primary fills, 9.13:1 against primary |

### Status and judge accents

Append `-fg`, `-bg` or `-border` to the prefix. Pair color with a visible status or persona name. Contrast uses sRGB relative luminance for foreground on the matching background.

| Role | Prefix | Foreground | Background | Border | Contrast |
| --- | --- | --- | --- | --- | --- |
| Info / simulated | `--arena-status-info` | `#b3d2ff` | `#1a3554` | `#456994` | 8.08:1 |
| Success | `--arena-status-success` | `#94dcb6` | `#14372e` | `#376c58` | 8.15:1 |
| Warning | `--arena-status-warning` | `#f1ca86` | `#392d1b` | `#795d35` | 8.65:1 |
| Error | `--arena-status-error` | `#ffb1b6` | `#42242e` | `#8d4959` | 8.02:1 |
| Investor (adoption and viability) | `--arena-judge-investor` | `#f1c388` | `#372b1f` | `#785b3b` | 8.44:1 |
| Skeptic (risks and counter-evidence) | `--arena-judge-skeptic` | `#efa8b3` | `#39232f` | `#774455` | 7.50:1 |
| Technical Judge (feasibility) | `--arena-judge-tech` | `#8dd5ca` | `#153431` | `#35685f` | 7.98:1 |

---

## 4. Typography & Numeric Discipline

- **Primary Sans Stack (`--arena-font-sans`):** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (zero network font blocking, instant render, zero CLS).
- **Monospace Stack (`--arena-font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace` (timers, structured IDs, code snippets).
- **Type Scale:**
  - Home headline uses `clamp(3rem, 6vw, 5.5rem)`.
  - Workflow Page Display (`h1`): `1.875rem` (`30px`) mobile → `2.5rem` (`40px`) desktop, `line-height: 1.15`, `font-weight: 600`, `letter-spacing: -0.02em`.
  - Section Heading (`h2`): `1.25rem` (`20px`) → `1.5rem` (`24px`), `line-height: 1.3`, `font-weight: 600`.
  - Card / Group Title (`h3`): `1.0625rem` (`17px`), `line-height: 1.4`, `font-weight: 600`.
  - Body Copy: `1rem` (`16px`) minimum for readable prose and form inputs (prevents mobile iOS zoom), `line-height: 1.6`, measure capped at `65ch–72ch`.
  - Supporting / Meta: `0.875rem` (`14px`), `line-height: 1.5`.
- **Tabular Figures (`.tabular-nums`):**
  Applied to all countdown timers, rubric weights, criterion scores, word counts, and session timestamps (`font-variant-numeric: tabular-nums`) to prevent horizontal jitter during updates.

---

## 5. Spacing, Radius & Elevation

- **Spacing Grid:** 4px base (`4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px`). Interactive controls maintain at least `8px` (`0.5rem`) separation to prevent mis-taps.
- **Container & Breakpoints:**
  - Header, footer, Home, and workflow pages share a single `90rem` (`1440px`) capped container with responsive horizontal gutters (`1.25rem` / `20px` mobile, `2rem` / `32px` tablet, `4rem` / `64px` desktop `lg:`), yielding `1312px` content width at `1440px` and wide balanced margins at `1920px`.
  - Breakpoints: `375px` (narrow mobile baseline), `640px` (`sm`), `768px` (`md`), `1024px` (`lg`), `1280px` (`xl`).
  - `overflow-x: clip` on `html` and `body` to guarantee zero horizontal scroll without breaking sticky positioning.
- **Border Radius:**
  - `--arena-radius-sm`: `0.375rem` (`6px`) — badges, small controls
  - `--arena-radius-md`: `0.5rem` (`8px`) — buttons, inputs, textareas
  - `--arena-radius-lg`: `0.75rem` (`12px`) — cards, dialogs, callouts
  - `--arena-radius-full`: `9999px` — status pills
- **Shadows (Elevation):**
  - `--arena-shadow-sm`: `0 1px 2px 0 rgb(0 3 9 / 0.22)`
  - `--arena-shadow-md`: `0 4px 12px -2px rgb(0 3 9 / 0.32), 0 2px 4px -2px rgb(0 3 9 / 0.16)`
  - `--arena-shadow-lg`: `0 16px 32px -8px rgb(0 3 9 / 0.42), 0 4px 12px -4px rgb(0 3 9 / 0.22)`

---

## 6. Interactive States, Motion & Accessibility

- **Touch Targets:** All buttons, links in navigation/headers, and close triggers enforce `min-height: 44px` (`min-h-11`) and `min-width: 44px` where icon-only.
- **Focus Ring:** Every interactive element uses `:focus-visible` with a `3px` solid `#aad4ff` outline and `3px` offset (`outline: 3px solid var(--arena-focus-ring); outline-offset: 3px;`), appearing immediately on keyboard navigation.
- **Hover / Active / Disabled / Loading:**
  - Limit hover feedback to fine pointers with hover support. Buttons scale to `0.97` on pointer press. Use `cubic-bezier(0.23, 1, 0.32, 1)` ease-out and list the properties explicitly. Suppress press motion for reduced motion.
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
