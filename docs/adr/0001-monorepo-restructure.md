# 1. Restructure Pars as an integrated monorepo

- **Status:** Proposed
- **Date:** 2026-08-09
- **Deciders:** Mark Aronov
- **Supersedes:** the layout described in `CLAUDE.md` § "Project overview"

---

## Context

Pars is a Bun workspace, but only nominally. The root mixes four unrelated kinds of
directory at one level — deployables (`frontend/`, `backend-express/`, `backend-nestjs/`),
libraries (`packages/`), docker-compose stacks that are not workspaces at all
(`database-*/`, `messaging-*/`, `search-typesense/`), and loose docs and API collections.
Nothing in the tree says which of those is deployed, which is imported, and which is a demo.

Four concrete problems follow from that, all verifiable in the current tree:

**1. Tooling has already drifted, and it is actively wrong.** Biome is `^2.4.15` at the
root, `^2.1.3` in `frontend` (declared as a `dependency`, not a `devDependency`), and
`^1.9.4` in both backends. The backends therefore lint with Biome 1 against a v2-schema
`biome.json`. Each workspace also carries its own `typescript ~5.8.3` and its own tsconfig
copy.

**2. The workspace list and every task are hand-maintained.** The root `package.json`
enumerates all five members explicitly and defines twenty scripts of the form
`cd X && bun run Y`. Adding a workspace means editing the root in three places.

**3. `@pars/db-adapters` is five packages in a trench coat, and it costs real weight.**
Its dependencies are `mongodb` + `postgres` + `@aws-sdk/client-s3` + `@langchain/openai` +
`@nestjs/common`. `backend-express` running Postgres-only still installs the Mongo driver,
the S3 client, and the OpenAI SDK. The package also depends on `@nestjs/common` purely for
exception classes — a framework dependency inside the layer whose entire purpose is to be
framework-agnostic.

**4. The frontend cannot import the API contract, so it duplicates it.** `PublicPost` and
`PublicUser` exist in `packages/db-adapters/src/types.ts`, and near-identical `Post` and
`UserProfile` interfaces are hand-written in `frontend/src/hooks/`. The frontend cannot
import the real ones because `@pars/db-adapters` would drag `postgres` and `mongodb` into
the browser bundle. The two definitions can drift silently.

Names for what follows, so the rest of the document is unambiguous:

| Term | Meaning |
| --- | --- |
| **Package-based monorepo** | Each workspace owns its deps and tooling. What Pars is today. |
| **Integrated monorepo** | Shared tooling, one version of each dev dependency, enforced boundaries. What Pars becomes. |
| **Single-version policy** | Exactly one version of any given dependency across the repo. |
| **Ports and Adapters** (Hexagonal) | A `core` owning interfaces (*ports*); implementations (*adapters*) depend inward on the core, never the reverse. |
| **Feature-Sliced Design (FSD)** | Frontend convention: ordered *layers*, domain *slices* within a layer, technical *segments* (`ui`/`model`/`api`/`lib`) within a slice. |

---

## Decision

Adopt the `apps/` + `packages/` + `tooling/` + `infra/` convention, name the backend layers
after Ports and Adapters, name the frontend structure after Feature-Sliced Design, and make
the boundaries mechanically enforced rather than documented.

### Target tree

```
pars/
├── apps/                       deployables — nothing may import these
│   ├── web/                    ← frontend/            @pars/web
│   ├── api/                    ← backend-express/     @pars/api
│   ├── api-nestjs/             ← backend-nestjs/      @pars/api-nestjs   (paused)
│   └── e2e/                    Playwright             @pars/e2e          (phase 7)
│
├── packages/                   libraries — may never import an app
│   ├── contracts/              @pars/contracts        wire types + validation schemas
│   ├── core/                   @pars/core             domain services + ports + tokens
│   ├── adapter-postgres/       @pars/adapter-postgres  Drizzle schema, migrations, PG repos
│   ├── adapter-mongo/          @pars/adapter-mongo     Mongo repos                 (paused)
│   ├── adapter-storage/        @pars/adapter-storage   local + S3 media providers
│   ├── adapter-openai/         @pars/adapter-openai    embedding provider
│   ├── config/                 @pars/config           validated env schema        (phase 7)
│   └── ui/                     @pars/ui               unchanged
│
├── tooling/                    dev config — never shipped, never imported at runtime
│   ├── tsconfig/               @pars/tsconfig         base.json · react.json · node.json
│   ├── biome/                  @pars/biome-config     one config, one version
│   ├── vitest/                 @pars/vitest-config    shared test setup
│   └── generators/             @pars/generators       scaffolds                   (phase 7)
│
├── infra/                      nothing importable
│   ├── postgres/               ← database-postgres-pgvector/
│   ├── mongodb/                ← database-mongodb/
│   ├── kafka/  nats/  typesense/
│   └── deploy/                 fly.*.toml · vercel.json · Dockerfiles
│
├── docs/
│   ├── adr/                    this file, and successors
│   └── api/                    Postman / Hoppscotch collections
│
├── package.json                workspaces: ["apps/*", "packages/*", "tooling/*"]
└── biome.json                  extends @pars/biome-config
```

### The dependency rule

```
apps/*  →  packages/adapter-*  →  packages/core  →  packages/contracts
apps/*  →  packages/core                              ↑
apps/web →  packages/ui, packages/contracts/types ────┘

apps never import apps.   packages never import apps.   contracts imports nothing.
```

`core` may import only `contracts`. It must never import an adapter — that is the
inward-pointing dependency rule, and it is what makes the paused Mongo path a package you
simply do not install rather than a folder you agree not to touch.

### Package specifications

| Package | Contains | Runtime deps | May import |
| --- | --- | --- | --- |
| `@pars/contracts` | `src/types.ts` (`PublicUser`, `PublicPost`, `FeedResult`, …) as `./types`; `src/dto/*` validation schemas as `./schemas` | `./types`: none. `./schemas`: `class-validator` | nothing |
| `@pars/core` | `services/`, `repositories/*.repository.interface.ts` (ports), `tokens.ts`, own error classes, `ports/database-driver.port.ts`, `ports/embedding.port.ts` | none | `@pars/contracts` |
| `@pars/adapter-postgres` | `postgres/*`, `schema/`, `drizzle/`, `drizzle.config.ts`, `postgres.driver.ts` | `postgres`, `drizzle-orm` | `@pars/core`, `@pars/contracts` |
| `@pars/adapter-mongo` | `mongo/*`, `collections.ts`, `mongo.driver.ts` | `mongodb` | `@pars/core`, `@pars/contracts` |
| `@pars/adapter-storage` | `local.storage.provider.ts` as `./local`, `s3.storage.provider.ts` as `./s3` | `@aws-sdk/client-s3` (optional peer, `./s3` only) | `@pars/core` |
| `@pars/adapter-openai` | `search/embeddings.ts` | `@langchain/openai` | `@pars/core` |
| `@pars/ui` | unchanged | `clsx`, `tailwind-merge` | nothing |
| `@pars/config` | env parsing + validation, one schema per app | `class-validator` | `@pars/contracts` |

Two consequences worth stating explicitly, because both are changes in behaviour:

**The driver registry moves to the composition root.** `src/drivers/registry.ts` today
statically imports both `postgresDriver` and `mongoDriver`, so `DRIVERS` eagerly pulls in
both adapters. In the split, a registry in `core` would depend on both adapters and violate
the dependency rule. The `DatabaseDriver` *interface* stays in `core` as a port; the
`DRIVERS` map and `getDriver()` move to `apps/api/src/bootstrap/`. This is the correct
Ports-and-Adapters placement — wiring ports to adapters is the application's job — and it
carries the `better-auth` type dependency (`AuthAdapter`) out of the shared layer along
with it. The same applies to `storage/registry.ts`.

**Contracts must distinguish domain types from wire types.** `PublicPost.createdAt` is a
`Date` in `types.ts`; the frontend's hand-written `Post.createdAt` is a `string`, because
JSON has no date type and both are correct on their own side. `@pars/contracts` therefore
needs a serialized view of each type (a `Serialized<T>` mapped type, or explicit `Wire*`
interfaces) rather than exporting the domain shapes directly to the browser. Getting this
wrong produces types that compile and lie.

### Enforcement

Documented rules decay; these do not. In increasing order of cost:

1. **`exports` maps with no wildcard.** `"exports": { ".": "./src/index.ts" }` and *no*
   `"./*"` entry makes `import '@pars/core/services/post.service'` fail at module
   resolution. `packages/ui/package.json` already does this correctly; nothing else does.
2. **TypeScript project references** (`"composite": true` + `references`). Gives incremental
   cross-package builds, and errors when a package imports something it has not declared.
3. **`dependency-cruiser`** in CI with the rule set above encoded. Also renders the graph,
   which is worth checking in beside this ADR.
4. **Biome `noRestrictedImports`** per FSD layer inside `apps/web` (see below). Verify the
   `patterns` schema against the installed Biome major — it changed between v1 and v2.

### Task running

Replace all twenty `cd X && bun run Y` scripts with Bun's native filtering — no new
dependency, and the root stops needing edits when a workspace is added:

```jsonc
"scripts": {
  "build":       "bun run --filter '*' build",
  "lint":        "bun run --filter '*' lint",
  "test":        "bun run --filter '*' test",
  "typecheck":   "bun run --filter '*' typecheck",
  "dev":         "bun run --filter '@pars/api' --filter '@pars/web' dev",
  "dev:api":     "bun run --filter '@pars/api' dev",
  "db:generate": "bun run --filter '@pars/adapter-postgres' db:generate",
  "db:migrate":  "bun run --filter '@pars/adapter-postgres' db:migrate"
}
```

Turborepo is deferred, not rejected — revisit when CI wall time justifies remote caching
and `--filter=...[origin/master]` to replace the hand-written path filters in `ci.yml`.

### Frontend internals (`apps/web/src/`)

Feature-Sliced Design, with the existing atomic-design ladder living *inside* the shared
layer — which is FSD's own guidance rather than a compromise. The numeric prefixes are kept
because they encode import direction and make the lint rule trivial to write.

```
apps/web/src/
├── 0-shared/      api/http.ts · auth/client.ts · lib/ · generic hooks
├── 1-ions/        design tokens (moved out of components/)
├── 2-atoms/       Button · Input · Avatar · Spinner — ZERO domain, ZERO data access
├── 3-molecules/   Field · Dialog · Drawer · DropdownMenu — still domain-free
├── 4-features/    slices: post/ user/ auth/ feed/ thread/ topic/ media/ search/
│                    each with segments ui/ · model/ · api/ and an index.ts barrel
├── 5-layouts/     AppLayout · AuthLayout
├── 6-pages/       thin — compose features and layouts, no fetching
└── app/           main.tsx · router.tsx · providers · ThemeEngine
```

Rules: layer `N` imports only from layers `< N` plus `0-shared`; a feature's internals are
private behind its `index.ts`; **atoms and molecules may not import `0-shared/api`,
`0-shared/auth`, or any feature.** That last rule is what mechanically corrects the current
misclassifications — `PostCard` (an "atom" that calls `useDeletePost`, `useToggleLike`, and
`authClient`) and `UserCard` (a 238-line "molecule" with mutations and dialogs).

Add path aliases (`@shared/*`, `@ions`, `@atoms`, `@molecules`, `@features/*`) to
`tsconfig.app.json` and `vite.config.ts` **before** moving any file — every subsequent move
then becomes a find-replace on aliases instead of on `../../` chains.

---

## Phases

Each phase ends green and is committed alone. The ordering contains two hard
prerequisites, not preferences.

| # | Phase | Verify |
| --- | --- | --- |
| 1 | Extract `tooling/` — one tsconfig base set, one Biome config and version. Fixes the Biome 1/2 split. | `bun run lint` clean in all workspaces |
| 2 | Root scripts → `bun run --filter`; workspaces → globs | every script runs from a clean checkout |
| 3 | **The move.** `git mv` to `apps/*`, `infra/*`, `docs/*`; rename packages to `@pars/*`; update all 46 referencing files | full CI green, both Dockerfiles build, `fly deploy --dry-run` |
| 4 | Extract `@pars/contracts`; delete the duplicated `Post`/`UserProfile` in `apps/web` | frontend typechecks against real contracts |
| 5 | Split `db-adapters` → `core` + `adapter-*`; move both registries to the composition root; drop `@nestjs/common` from `core` for own error classes | `apps/api` installs without `mongodb`; tests green |
| 6 | `exports` maps · project references · dependency-cruiser · Biome layer rules | a deliberate boundary violation fails CI |
| 7 | Contract-first client; then generators, `@pars/config`, `apps/e2e`, changesets | a renamed backend route breaks the frontend build |

**Phase 3 is the one to protect.** Everything before and after it is code-local and
reversible; phase 3 changes CI, Dockerfiles, fly.toml, dependabot, husky, lint-staged and
eight Claude config files at once, and mistakes there fail at push or deploy time rather
than at compile time. Nothing else goes in that commit.

**Phase 5 gotcha:** `drizzle.config.ts` and `drizzle/` move into `@pars/adapter-postgres`,
so every `db:*` proxy script re-points. A wrong migrations path fails *silently* rather than
loudly — verify with a no-op `drizzle-kit generate` that emits zero new SQL.

**Hard prerequisites:** phase 6's `exports` maps are worthless until package boundaries stop
moving (so: after 5), and phase 7's generators would need rewriting if built before the
structure settles (so: last).

### Files to update in phase 3

46 files reference the current paths.

- **Workspace wiring** — root `package.json` (workspaces + all scripts), each workspace's
  `package.json` (name + `workspace:*` refs), `bun.lock` (regenerate, never hand-edit)
- **TypeScript** — every `tsconfig*.json`, plus `paths` and `references` between them
- **CI/CD** — `.github/workflows/{ci,deploy,security}.yml` (path filters *and* job
  matrices), `.github/dependabot.yml` — dependabot lists an explicit `directory:` per
  ecosystem, and a workspace missing from it silently stops receiving updates
- **Hooks and lint** — `.husky/pre-push`, `.lintstagedrc.json` (all four glob keys)
- **Deploy** — `vercel.json` (`cd frontend` → `cd apps/web`), both `fly.toml`, both
  `Dockerfile`, `.dockerignore`
- **Tests** — `apps/api/__tests__/{setup,globalSetup,helpers}.ts`, `vite.config.mts`,
  `apps/api-nestjs/__tests__/globalSetup.ts` — all reference sibling paths
- **Claude config** — `.claude/settings.json`, `.claude/stop-gate.json`,
  `.claude/protected-paths.json`, `.claude/commands/{check-all,dev-up}.md`,
  `.claude/skills/{db-migration,new-feature,frontend-component}/SKILL.md`,
  `.claude/agents/{parity-reviewer,frontend-design-reviewer}.md`
- **Docs and editor** — `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `Pars.code-workspace`,
  `.gitignore`, each infra `README.md`, `search-typesense/demo/semantic-search-demo.ts`

Use `git mv` throughout so history follows the files.

---

## Consequences

**Gained.** The dependency graph is readable from the tree alone and enforced by the module
resolver. `apps/api` stops installing `mongodb`, `@aws-sdk/client-s3`, and
`@langchain/openai` unless it uses them. One Biome and one TypeScript version repo-wide. The
frontend consumes the real API contract, so backend route and shape changes surface as
compile errors instead of runtime 404s. Adding a workspace requires no root edit. The paused
Mongo path becomes an uninstalled package rather than a documented convention.

**Costs.** Phase 3 is a large, non-atomic change touching 46 config files; every open branch
must rebase across it. Deployment configuration moves, so Fly and Vercel both need
re-verification before the next release. Contributors and existing documentation refer to
paths that no longer exist until `CLAUDE.md` and `README.md` are rewritten in the same
commit.

**Deferred, not rejected.** Turborepo (revisit on CI wall time); publishing any package
(everything stays `private: true`).

---

## Alternatives considered

**Bounded-context packages (`packages/post/`, `packages/user/`, …) instead of technical
layers.** Rejected for now, on a technical blocker rather than effort: the Drizzle schema is
one foreign-key graph (posts→users, threads→topics, media→users) and `drizzle-kit generate`
diffs it as a unit into one ordered migration history. A `packages/post` context therefore
could not own its data layer end to end — it would reach into a shared schema package and a
shared migration history, producing context-shaped folders around a shared database: the
cost of the split with none of the isolation. The vertical readability is available anyway
by organizing *inside* `core/src/` by context (`core/src/post/`, `core/src/user/`), which
also leaves the promotion path open for when a context earns a separate schema or database.

**Nx, with `apps/` + `libs/` and tag-based `enforce-module-boundaries`.** Its library
taxonomy (`feature-`, `ui-`, `data-access-`, `util-` prefixes plus `scope:` tags) is the
most formal convention available and the source of much of the naming here. Rejected as
tooling because Nx's generators and executors are a large surface for a repo this size,
and `exports` maps plus project references get most of the enforcement for none of the
lock-in. The naming conventions are adopted; the tool is not.

**Leaving the structure and only fixing the Biome drift.** Rejected: it addresses the
symptom that is currently visible and none of the four causes, and the duplicated frontend
contract would keep drifting.
