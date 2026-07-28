---
description: Type-check, build, and lint every package in the monorepo
---

Run these checks in order, reporting failures as they occur rather than stopping at the first one (each package is independent):

1. `cd backend-express && bunx tsc --noEmit`
2. `cd backend-express && bun run build`
3. `cd backend-express && bun run lint`
4. `cd frontend && bun run build` (this already runs `tsc -b && vite build`, so it covers both type-check and build)
5. `cd frontend && bun run lint`

`packages/db-adapters` and `packages/ui` have no standalone tsc/lint/build scripts — their TypeScript is consumed directly by the backends, so type errors there already surface through step 1.

Summarize results as a pass/fail table per package (typecheck / build / lint), then fix any real failures — don't just report them. Fixes that touch business logic go in `packages/db-adapters` per this repo's CLAUDE.md rule, not in a backend's routing layer.

## Optional — NestJS (currently paused)

`backend-nestjs` is excluded from CI/pre-push while the project's default path is Express +
Postgres/pgvector (see CLAUDE.md "NestJS + MongoDB (paused)"), but it's still present and should
still build. Run these only if asked to check it, or before reactivating it:

6. `cd backend-nestjs && bunx tsc --noEmit` — `bun build` doesn't type-check, so this is the only thing that catches type errors here.
7. `cd backend-nestjs && bun run build`
8. `cd backend-nestjs && bun run lint`
