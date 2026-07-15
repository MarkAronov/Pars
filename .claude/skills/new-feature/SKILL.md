---
name: new-feature
description: Procedure for adding or changing ANY backend feature in Pars — new
  endpoint, route, validation rule, authorization check, query, or business-logic
  change. Use whenever the user says "add an endpoint", "new API", "add a route",
  "change how X works", "add validation", "let users do Y", or describes any
  feature touching data or the API — even if they mention only one backend or
  neither. This repo has TWO backends over ONE shared service layer; skipping
  this procedure is how they drift apart.
---

# Adding a feature across both backends

Pars is a framework-comparison project: `backend-nestjs` and `backend-express` must expose the
*same* API over the *same* shared services. Logic written into either backend's routing layer
defeats the project's purpose and creates drift the parity-reviewer exists to catch. Work in this
order so parity holds by construction:

## Step 1: Business logic — once, in the shared package

All validation, authorization, and data access goes in `packages/db-adapters/src/`:

- **Services** (`src/services/`) — framework-agnostic classes, no Nest decorators, depend on
  repository *interfaces*.
- **Repositories** — if data access changes, update the interface AND BOTH implementations
  (Postgres and Mongo). A method added to only one adapter compiles fine and then breaks at
  runtime under the other `DATABASE_DRIVER` — TypeScript won't save you if the interface wasn't
  updated first, so change the interface first and let the compiler force both adapters.
- **DTOs** live here too, shared by both backends.
- Repositories must project only public-facing fields (`PublicUser` pattern) — never password
  hashes or internal fields.

If the change needs a schema change, follow the db-migration skill before continuing.

## Step 2: Routing glue — in BOTH backends

Each backend gets only wiring, never logic:

- `backend-nestjs/`: controller method + module wiring, `SessionAuthGuard` / `RolesGuard` +
  `@Roles(...)` as needed, delegate straight to the shared service.
- `backend-express/`: route registration + middleware equivalents of the same guards, same
  shared service call, same response shape and status codes.

A condition, query, or validation rule inside a controller or route handler is logic in the wrong
layer — move it to the shared service even if it's one line.

## Step 3: Verify parity and health

1. Launch the `parity-reviewer` agent on the diff — it exists precisely for this moment.
2. Typecheck both backends: `bunx tsc --noEmit` in each (the stop-gate hook also does this).
3. If the feature is user-visible, update the API endpoint reference in CLAUDE.md.

## Example

Input: "let users bookmark posts"
Output shape: `BookmarkService` + repository interface method + Postgres impl + Mongo impl in
`packages/db-adapters`; `POST /api/posts/:id/bookmark` controller method in backend-nestjs;
matching Express route in backend-express; parity-reviewer run; both backends typechecked.
