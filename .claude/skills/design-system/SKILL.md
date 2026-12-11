---
name: design-system
description: Broker2Broker's visual design system (dark navy + orange, with a dithered/retro direction). Use before creating or restyling any frontend UI — components, pages, CSS — so new work uses the shared tokens and rules.
---

# Broker2Broker Design System

## Intent
A dark, high-contrast B2B interface: navy surfaces, one orange accent, and a
dithered (dot-pattern, limited-palette) visual layer used sparingly for
character, never at the cost of legibility.

## Tokens (source of truth: `src/index.css` `:root`)
Always use the CSS variables; never hard-code the raw values below in component CSS.

- **Accent:** `--color-accent` #f67d00, `--color-accent-hover` #ff9a33, `--color-accent-contrast` #ffffff (text on accent)
- **Surfaces:** `--color-bg` #00152a → `--color-bg-elevated` #0a2744 → `--color-bg-elevated-2` #123355 (each step = one level of elevation)
- **Text:** `--color-text` #f5f7fa, `--color-text-muted` #9fb0c3
- **Borders:** `--color-border` (16% white), `--color-border-strong` (32% white)
- **Status:** `--color-success` #3dd68c, `--color-danger` #ff5c5c
- **Type:** `--font-family` (system-ui stack); sizes `--font-size-sm/base/lg/xl/2xl` (0.875 / 1 / 1.25 / 1.75 / 2.5rem)
- **Spacing:** `--space-1..5` (0.25 / 0.5 / 1 / 1.5 / 2.5rem)
- **Radius:** `--radius-sm` 6px, `--radius-md` 10px, `--radius-lg` 1.5rem

If a value you need isn't a token, add a token to `src/index.css` rather than a one-off value.
Legacy CSS still has raw `#f67d00` / `#ff9020` in places — migrate to the variables when touching that file.

## Dithering
Dithering is an accent, not a surface treatment. It gives the app character in
places where nobody is reading or comparing data.

### Where
- **Use:** landing/About/pricing hero backgrounds; status pages (approval pending, no
  active plan, restricted, declined); empty states (no properties, no
  associates, no results); property image placeholders (loading or no photos).
- **Use with care:** subscription plan card bands (density rises with tier),
  dividers between surface levels on long pages, loading skeletons.
- **Never:** behind body text, forms or tables; on real property photos; in
  the admin dashboard.

### Palette
- **Default (2 colours):** `--color-bg` + `--color-bg-elevated-2`. Safe anywhere on the list above.
- **Accent (3 colours):** add `--color-accent` only for hero/highlight moments.
  At most **one** accented dither per screen.
- Never introduce new colours for dithering; it must be built from tokens.

### Technique
**Patterns: Bayer tile as a CSS mask over a token colour.** The tile is a
monochrome ordered-dither (Bayer 4×4) image with transparent "off" pixels; the
colour comes from `background-color` (a token), so the same tile works in any
palette.

- Tiles live in `src/FrontEnd/assets/dither/` at fixed densities:
  `bayer-25.svg`, `bayer-50.svg`, `bayer-75.svg` (% of pixels on), for bands,
  placeholders and skeletons.
- **Large background fields (heroes): `sparse-16.svg`**, one dot per 16×16 tile
  (`mask-size: var(--dither-cell-16)`). Large fields stay this quiet: no
  denser edges or vignettes on top.
- **Dithered hero bands: use the shared classes in `src/index.css`**, never copy the
  CSS. Add `dither-band` to a full-width wrapper for the sparse navy field (fade-in
  and reduced-motion included), and optionally a `<div className="dither-strip"
  aria-hidden="true"/>` inside it for the one-row orange strip. The content inside
  needs a backing. Both the landing and pricing pages put `dither-band` on the whole
  `<main>`: the hero/header card gets a 50% `--color-bg` backing (dots show through
  faintly, text stays opaque), and cards, tables and other body text get a solid one.
  The landing page adds the orange strip under its hero (inside a `position: relative`
  wrapper); pricing has none, because the plan cards already carry the orange.
- Add a density only when an existing one can't do the job.
- Layer it on a pseudo-element so the dither never touches the content box:

  ```css
  .hero { position: relative; background: var(--color-bg); }
  .hero::before {
    content: "";
    position: absolute;
    inset: 0;
    background-color: var(--color-bg-elevated-2);
    mask-image: url(../assets/dither/bayer-50.svg);
    mask-size: var(--dither-cell);
    mask-repeat: repeat;
    image-rendering: pixelated;
    pointer-events: none;
  }
  ```
- **Gradients/fades:** stack a `linear-gradient` mask with the tile and use
  `mask-composite: intersect`, or step between density tiles in bands. Don't
  fade with `opacity`; that just greys the dither out.

**Illustrations (status pages, empty states, placeholders): pre-dithered pixel-art
SVGs**, stored in `src/FrontEnd/assets/dither/illustrations/`, one file per colour
layer: `<name>.svg` (body) and optionally `<name>-accent.svg` (at most one accent
layer). Render them as CSS masks on a decorative element, not `<img>`, so the
colours come from tokens: body layer `background-color: currentColor`, accent
layer `var(--color-accent)`. Size each art pixel as a whole multiple of
`--dither-dot` (see `.property-grid-empty-art`). They are decorative
(`aria-hidden="true"`); the message lives in real, translated text.

### Scale
- Tokens in `src/index.css`: `--dither-dot: 2px` (one Bayer pixel) and
  `--dither-cell: calc(var(--dither-dot) * 4)` (one 4×4 tile), plus
  `--dither-cell-16: calc(var(--dither-dot) * 16)` for the sparse tile.
- `--dither-dot` becomes 3px from the large breakpoint (≥1200px) up; the
  override lives in `src/index.css`, so components never set dot sizes themselves.
- Bayer thresholds nest (every pixel on at 25% is also on at 50%), so stacking
  tiles of the same colour and grid origin reads as one smooth density step.
- Dots are whole CSS pixels and rendered with `image-rendering: pixelated`, so
  they stay crisp on high-DPI screens. Never scale a tile by a fractional amount.

### Motion
- Static by default.
- Allowed: the loading-skeleton dither shimmer and a slow fade-in on the hero.
- Both are disabled under `@media (prefers-reduced-motion: reduce)`.

### Rollout
Start with the landing hero and one empty state. Extend to the rest of the
"Use" list only once those two look right.

## Accessibility
- Target WCAG 2.2 AA: 4.5:1 for body text, 3:1 for large text and UI boundaries.
- Every interactive element is keyboard-reachable with a visible `:focus-visible` style.
- Hit areas at least 24×24px (prefer 44×44 on touch).
- Dither patterns are decorative: never put text directly on them without a solid backing.

## Content
- The UI is bilingual (Greek default, English) via react-i18next — no hard-coded user-facing strings.
- Greek labels run longer than English: layouts must tolerate wrapping and long words.
- Tone: concise, confident, helpful.

## Rules: Do
- Use semantic tokens over raw values.
- Keep interaction states explicit: default, hover, focus-visible, active, disabled, loading, error.
- Design empty, loading and error states for every data view.
- Make layouts responsive by default (min supported width 320px).

## Rules: Don't
- Low-contrast text (e.g. muted text on `--color-bg-elevated-2` without checking).
- More than one accent colour competing on a screen.
- Inconsistent spacing — stay on the `--space-*` scale.
- Decorative motion without purpose; respect `prefers-reduced-motion`.
- Ambiguous labels or icon-only buttons without an accessible name.

## Review checklist
- [ ] No raw colours/sizes in new CSS — tokens only
- [ ] All states styled, including focus-visible
- [ ] Contrast checked against the actual surface it sits on
- [ ] Works at 320px and with Greek text
- [ ] Strings go through i18n
- [ ] Dithering only in an allowed place, built from tokens, never behind text
- [ ] At most one accented dither on the screen; motion off under reduced-motion
