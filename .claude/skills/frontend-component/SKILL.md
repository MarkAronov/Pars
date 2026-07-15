---
name: frontend-component
description: Procedure for creating or restyling ANY frontend UI in Pars — a
  component, page, card, dialog, menu, layout, or visual tweak. Use whenever the
  user says "new component", "add a page", "build the UI for", "make a card",
  "restyle", "change the look of", or asks for anything rendered in the browser —
  even if they don't mention atomic design or tokens. The repo's design-token and
  layer rules are strict and violations fail review.
---

# Building frontend components

The frontend uses strict atomic design with a token (ion) layer. Hardcoded design values are the
main review failure, so resolve tokens BEFORE writing JSX.

## Step 1: Pick the layer

Under `frontend/src/components/`:

- `2-atoms/` — one self-contained primitive (a card, a drawer, a menu).
- `3-molecules/` — composes atoms (a header, a user card, a card group).
- `4-organisms/` — complex composition or page-level wrapper.
- `5-templates/` — layout shell only.
- `6-pages/` — full route target; keep it thin and delegate layout to a template.

A layer may only import from layers below it plus `1-ions`. If a new atom needs another atom,
it's probably a molecule.

## Step 2: Resolve design tokens first

Every design value comes from `1-ions` (`COLORS`, `HOVER`, `GAP`, `PADDING`, `STACK`, `FONT`,
`TEXT`, `WEIGHT`, `LEADING`, `ICON`, `AVATAR`, `BORDERS`, `LAYOUT`, `ZINDEX`).

- Before writing a class, check the relevant ion file for an existing token.
- Missing value? Add it to the ion file and export it from `1-ions/index.ts` — never inline it.
- Structural utilities are fine to hardcode: `flex`, `grid`, `items-center`, `justify-between`,
  `relative`, `absolute`, `overflow-hidden`, `flex-1`, `w-full`, and similar layout-only classes.
  The test: if a designer could change it (color, size, spacing, radius, font), it's a token.

```ts
import { BORDERS, COLORS, GAP, TYPOGRAPHY } from '../1-ions';
className={cn('flex items-center', COLORS.bg, TYPOGRAPHY.TEXT.sm, BORDERS.RADIUS.lg, GAP.md)}
```

## Step 3: Write it to house rules

- `cn()` from `../../lib/utils` is the only class merger. No template-literal class names.
- Interactive elements are `<button>` or proper role elements — Biome's a11y rules block
  clickable `<div>`s.
- Arrow functions only, no comments, no `any`, no non-null `!`.
- Session state via `authClient.useSession()`; API calls via hooks in `frontend/src/hooks/` or
  `api` from `frontend/src/lib/api.ts` — never raw `fetch` in a component.
- New page? Wire it in `frontend/src/router.tsx`, and remember the pathless layout quirk:
  authenticated routes are addressed as `/app/...` in TypeScript params
  (`useParams({ from: '/app/u/$username' })`), while public routes are not.

## Step 4: Verify

From `frontend/`: `bun run build` then `bun run lint`. Both must pass — fix everything they
report before calling the work done. For visual changes, offer to verify in the browser
(Playwright MCP or `bun run dev:frontend`).
