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

Keep Astryx neutral in dark mode. Use an abyssal Prussian canvas (`#07111f`) with an animated Ocean Solitude coastal sea-fog backdrop (`#EAF3F5`, `#78B0BE`, `#244A73`, `#07111F`) behind the transparent top header (`HUSTLY SHADOW-ARENA` brand mark in Prussian ink paired with the `liquidGL` navigation switcher pill) and translucent Liquid Glass surfaces across every route: preview pane, catalog/detail/sprint/verdict cards (`Card` and `GlassPane`), primary/secondary/destructive buttons and CTA pills (`Button`, `.arena-cta`, `.arena-primary`), catalog filters, challenge actions, timer, and judges bar.

Across every route, `.arena-backdrop` is strictly contained (`contain: strict`) and renders four asynchronous GPU-composited mist plumes (`.arena-mist-a` through `.arena-mist-d` morphing independently over `7.5s`–`11.5s` via `translate3d`, non-uniform `scale(x, y)`, and `rotate`, disabled automatically under `prefers-reduced-motion: reduce`), a damped white pointer aura (`.arena-cursor-glow`, `0.085` `requestAnimationFrame` lerp on fine pointers), and a static 35mm grain overlay, while `.arena-optics::before` adds a gently pulsing coastal mist halo (`9s`) behind `.arena-preview` and `.arena-turn` with a crisp `1.5px` rim on `.arena-preview::before`. The 5px–18px frost blur softens the interior while damped spring pointer movement translates a subtle corner sheen (`GlassPane`). Glass surfaces use deep smoked navy or translucent cobalt/crimson tints without a horizontal top-band wash. In `src/lib/liquid-glass.ts`, `[data-refract]` elements—including all `Card` surfaces (`bevelWidth: 0.035`, `bevelDepth: 0.055`, `aberration: 0.18`), `Button` and CTA controls (`bevelWidth: 0.14`, `bevelDepth: 0.038`, `aberration: 0.14`), `GlassPane`, `.arena-lens-thumb` switcher/tab capsules, filters, sticky actions, timer, and judges bar—receive `liquidGL`-inspired thin bezel refraction maps (`feDisplacementMap` with Cauchy RGB dispersion where blue bends further than red) paired with Schlick Fresnel and dual-light Blinn-Phong specular rim maps (`--lg-specular-map`). Reduced transparency, forced colors, and `@supports not (backdrop-filter: ...)` fall back to solid surfaces. Measure contrast after compositing, including hover and focus.

The three preview tabs use identical tracks and overlapping grid panels to reserve the height of the longest question. The sliding `.arena-lens-thumb` and `.arena-nav` pill are real DOM elements carrying `data-refract` so they bend the track along their capsule rim while preserving native keyboard navigation and tab semantics. Switch the lens in 340ms (`cubic-bezier(0.32, 0.72, 0, 1)`) and crossfade the answer context in 240ms (`cubic-bezier(0.23, 1, 0.32, 1)`) using GPU-composited `opacity` and `transform`. Keep keyboard changes immediate. Only the preview allows persona selection. The active speaker in practice comes from the session. Use the same saturated orange, rose and emerald for the active name and indicator. The practice panel uses three static identities with distinct icons and a visible Speaking or Thinking label.

Keep the current question and response on a single pane, split at 64rem and stacked below it. The evidence quote has a dark backing and a speaker-colored rule. Keep the draft on an opaque surface. Place the submission and previous answers in disclosures below the current turn so the editor stays in place as the history grows.

### Surfaces and controls

| Token | Value | Use |
| --- | --- | --- |
| `--arena-bg-canvas` | `#07111f` | Page canvas |
| `--arena-bg-surface` | `#0f172a` | Workspace |
| `--arena-bg-subtle` | `#111827` | Raised surface |
| `--arena-text-primary` | `#f8fafc` | Headings and body, >13:1 on raised surface |
| `--arena-text-secondary` | `#cbd5e1` | Supporting copy, >7.5:1 on raised surface |
| `--arena-text-muted` | `#94a3b8` | Hints and captions, >6:1 on raised surface |
| `--arena-border-subtle` | `#26344c` | Hairline dividers and card boundaries |
| `--arena-border-strong` | `#687f99` | Control boundaries, 4.29:1 on the raised surface |
| `--arena-accent-primary` | `#92bcff` | Links and progress, 9.17:1 on the raised surface |
| `--arena-accent-primary-hover` | `#b8d4ff` | Link hover |
| `--arena-accent-primary-soft` | `#203858` | Selected background |
| `--arena-focus-ring` | `#aad4ff` | Keyboard outline, 11.46:1 on the raised surface |
| `--arena-on-accent` | `#ffffff` | Text on action fills, 5.17:1 against action |
| `--arena-action` | `#2563eb` | Primary action |
| `--arena-action-hover` | `#1d4ed8` | Primary action hover |

### Status and judge accents

Append `-fg`, `-bg` or `-border` to the prefix. Pair color with a visible status or persona name. Contrast uses sRGB relative luminance for foreground on the matching background.

| Role | Prefix | Foreground | Background | Border | Contrast |
| --- | --- | --- | --- | --- | --- |
| Info / simulated | `--arena-status-info` | `#b3d2ff` | `#1a3554` | `#456994` | 8.08:1 |
| Success | `--arena-status-success` | `#94dcb6` | `#14372e` | `#376c58` | 8.15:1 |
| Warning | `--arena-status-warning` | `#f1ca86` | `#392d1b` | `#795d35` | 8.65:1 |
| Error | `--arena-status-error` | `#ffb1b6` | `#42242e` | `#8d4959` | 8.02:1 |
| Investor (adoption and viability) | `--arena-judge-investor` | `#ff9414` | `#372b1f` | `#785b3b` | 6.22:1 |
| Skeptic (risks and counter-evidence) | `--arena-judge-skeptic` | `#ff5274` | `#39232f` | `#774455` | 4.61:1 |
| Technical Judge (feasibility) | `--arena-judge-tech` | `#00d887` | `#153431` | `#35685f` | 7.13:1 |

---

## 4. Typography & Numeric Discipline

- **Primary Sans Stack (`--arena-font-sans`):** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (zero network font blocking, instant render, zero CLS).
- **Monospace Stack (`--arena-font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace` (timers, structured IDs, code snippets).
- **Type Scale:**
  - Home headline uses `clamp(3rem, 6vw, 5.25rem)`.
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
  - Header, footer, Home, and workflow pages share a single `82rem` (`1312px`) capped container with responsive horizontal gutters (`1.25rem` / `20px` mobile, `2rem` / `32px` tablet, `4rem` / `64px` desktop `lg:`), yielding `1184px` content width at `1440px` and wide balanced margins at `1920px`.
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
