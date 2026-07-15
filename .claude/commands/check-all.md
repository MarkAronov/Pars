---
description: Type-check, build, and lint every package in the monorepo
---

Run these checks in order, reporting failures as they occur rather than stopping at the first one (each package is independent):

1. `cd backend-nestjs && bunx tsc --noEmit` — `bun build` doesn't type-check, so this is the only thing that catches type errors here.
2. `cd backend-nestjs && bun run build`
3. `cd backend-nestjs && bun run lint`
4. `cd backend-express && bunx tsc --noEmit`
5. `cd backend-express && bun run build`
6. `cd backend-express && bun run lint`
7. `cd frontend && bun run build` (this already runs `tsc -b && vite build`, so it covers both type-check and build)
8. `cd frontend && bun run lint`

`packages/db-adapters` and `packages/ui` have no standalone tsc/lint/build scripts — their TypeScript is consumed directly by the two backends, so type errors there already surface through steps 1 and 4.

Summarize results as a pass/fail table per package (typecheck / build / lint), then fix any real failures — don't just report them. If a fix touches business logic shared by both backends, make it once in `packages/db-adapters` per this repo's CLAUDE.md rule, not in either backend's routing layer.
