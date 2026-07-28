# Pars — Project Rules & Coding Standards

## Project overview

Pars is a social platform (posts, follows, threads, topics) built as a monorepo. The default,
actively developed stack is **Express + PostgreSQL/pgvector**, routing to shared business logic in
`packages/db-adapters`. The repo also still contains a second framework implementation
(`backend-nestjs`) and a second database driver (MongoDB) from when this was a side-by-side
framework comparison — that path still works but is currently paused (excluded from CI/deploy/
pre-push); see **"NestJS + MongoDB (paused)"** below before touching it.

```
/
├── backend-express/         Express + Drizzle → PostgreSQL/pgvector, better-auth sessions — the
│                            active backend
├── backend-nestjs/          NestJS — same shared services, thin Nest-native routing layer.
│                            Paused: not part of CI/deploy/pre-push, but still functional.
├── frontend/                React 19 + Vite + TanStack Router, Tailwind CSS, Biome
├── packages/
│   ├── ui/                  @pars/ui — shared behavioral utilities (cn, hooks)
│   └── db-adapters/         @pars/db-adapters — shared Drizzle schema, repository
│                            interfaces/Postgres+Mongo adapters, and the framework-agnostic
│                            services both backends route requests to
├── database-postgres-pgvector/  Postgres+pgvector infra (docker-compose only) — the active DB
├── database-mongodb/            MongoDB infra (single-node replica set). Paused with backend-nestjs.
├── messaging-kafka/             Kafka (KRaft) + RabbitMQ + Redis/BullMQ — infra + demo scripts,
│                                 not wired into either backend
├── messaging-nats/              NATS + JetStream — infra + demo scripts, not wired into either backend
└── search-typesense/             Typesense + LangChain semantic-search demo
```

**Package manager:** Bun everywhere. Never use npm, yarn, or pnpm.

**When adding or changing a feature that touches business logic** (validation, authorization, data
access): make the change once in `packages/db-adapters/src/services|repositories`, not in
`backend-express`'s routing layer. `backend-express` should only ever need routing-glue changes
(new route + middleware wiring), never duplicated logic — that duplication is exactly what the
shared package exists to prevent. The interface/service layer in `packages/db-adapters` is
already fully DB- and framework-agnostic (it depends only on repository interfaces, never on
Postgres/Mongo types directly), which is what makes the paused NestJS/Mongo path possible to
resume later without a rewrite.

---

## Tech stack

### Backend (backend-express — the active backend)
- **Runtime:** Bun + Express 5
- **ORM:** Drizzle ORM (schema at `packages/db-adapters/src/schema/`, connection helper at
  `backend-express/src/database/drizzle.ts`)
- **Auth:** better-auth with email/password + 2FA plugin, session cookies, Drizzle adapter
  (`backend-express/src/auth/auth.config.ts`)
- **Cache:** Redis via ioredis (`backend-express/src/database/redis.ts`)
- **DI:** no framework container — `backend-express/src/database/container.ts` is a manual
  composition root that builds the full repository/service set once at boot
- **Linting:** Biome
- **Error handling:** `backend-express/src/middleware/error.middleware.ts` maps `@nestjs/common`
  exception classes (`NotFoundException`, `ForbiddenException`, etc.) to HTTP responses — that
  dependency is intentional and unrelated to the paused NestJS backend, it's just a convenient
  typed-exception vocabulary shared by both backends' services layer

### Backend (backend-nestjs — paused, see below)
- **Runtime:** Bun + NestJS
- **Linting:** Biome (`unsafeParameterDecoratorsEnabled: true` for NestJS decorators)
- **API docs:** Swagger UI available at `http://localhost:3000/api` when running in dev

> **Note:** A `PrismaService` and `prisma.module.ts` exist in `backend-nestjs` but are unused —
> all API services and better-auth use Drizzle. Do not import or extend Prisma for new features.

### Frontend
- **Framework:** React 19 + Vite
- **Router:** TanStack Router (file: `frontend/src/router.tsx`)
- **Server state:** TanStack Query
- **Auth client:** better-auth client — use `authClient.useSession()`, NOT a custom Zustand store
- **Styling:** Tailwind CSS v4 + `cn()` from `@pars/ui` via `frontend/src/lib/utils.ts`
- **Icons:** Lucide React
- **Radix UI:** `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu` for accessible primitives
- **Animation:** Framer Motion for drawer/transitions
- **Linting:** Biome

### Shared
- **`@pars/ui`** (`packages/ui/`): exports `cn()`, `useHoverRipple`, `useReducedMotion`, `useIsMobile`. No Tailwind classes inside — each project owns its design tokens.

---

## NestJS + MongoDB (paused)

Pars started as a side-by-side comparison of two backend frameworks over two databases. That
comparison is currently paused — Express + Postgres/pgvector is now the project's default,
documented, and CI-gated path — but nothing was deleted. `backend-nestjs`, `database-mongodb/`,
and the Mongo adapters in `packages/db-adapters/src/mongo/` are all still present and fully
functional; only the *automatic* tooling around them was turned off.

**What still works today, unchanged:**
- `bun run dev:backend-nestjs` / `build:backend-nestjs` / `test:backend-nestjs` / `lint:backend-nestjs`
- `bun run dev:frontend-nestjs` (frontend pointed at `backend-nestjs`, via `env/.env.development.nestjs`)
- `docker compose up -d` in `database-mongodb/`, and `DATABASE_DRIVER=mongo` in either backend's `.env`
- `bunx drizzle-kit` commands are unaffected (Mongo has no migrations either way)

**What's currently off, and why:**
- `.github/workflows/ci.yml` — `backend-nestjs` excluded from the `changes` path filter and the
  `backend-ci` matrix (commented out, with a pointer back to this section)
- `.github/workflows/deploy.yml` — `deploy-backend-nestjs` job commented out (backend-nestjs's Fly
  app, if one exists, stops receiving deploys but is not destroyed)
- `.github/workflows/security.yml` — `backend-nestjs` excluded from path triggers and the
  `docker-scan` matrix
- `.husky/pre-push` — the `backend-nestjs` typecheck/build block and its `bun audit` line are
  commented out
- `.claude/stop-gate.json` — editing `packages/db-adapters` no longer forces a Stop-time typecheck
  of `backend-nestjs`
- `.claude/commands/check-all.md` — `backend-nestjs` checks moved to a trailing optional section

**To reactivate:** uncomment each block noted above, then swap this section and the "Tech stack"
ordering back if NestJS should be the default again. Everything needed to resume is a search for
"paused" across the files listed here.

---

## Frontend architecture: atomic design

Follow this strict hierarchy. Each layer builds on the one below:

```
frontend/src/components/
├── 1-ions/      Design tokens (colors, spacing, typography, sizing, borders, layout, zIndex)
├── 2-atoms/     Primitive components — PostCard, Drawer, ViewMediaDialog, PostOptionsMenu
├── 3-molecules/ Composite components — Header, Footer, UserCard, PostCardGroup
├── 4-organisms/ Complex compositions (ThemeEngine, page-level wrappers)
├── 5-templates/ Layout shells — AppLayout
└── 6-pages/     Full pages — HomePage, UserPage, ExplorePage, etc.
```

**Rules:**
- Atoms use only ions (tokens). Never custom inline design values.
- Molecules use atoms + ions.
- Organisms use molecules + atoms + ions.
- Templates compose organisms + molecules.
- Pages use all levels. Pages should be lightweight — delegate layout to templates.

---

## Design tokens (1-ions)

**All design values must come from the ion layer.** Never hardcode colors, spacing, or radii.

```ts
// ✅ Correct
import { COLORS, TYPOGRAPHY, BORDERS, GAP } from '../1-ions';
className={cn(COLORS.bg, TYPOGRAPHY.TEXT.sm, BORDERS.RADIUS.lg, GAP.md)}

// ❌ Wrong
className="bg-neutral-950 text-sm rounded-lg gap-4"
```

**Acceptable to hardcode:** Tailwind layout utilities — `flex`, `grid`, `items-center`, `justify-between`, `relative`, `absolute`, `overflow-hidden`, `flex-1`, `w-full`, etc. These are structural, not design values.

**Token files:**
- `colors.ts` — COLORS, HOVER (neutral-950 dark theme, violet accent)
- `spacing.ts` — GAP, PADDING, STACK
- `typography.ts` — FONT, TEXT, WEIGHT, LEADING
- `sizing.ts` — ICON, AVATAR
- `borders.ts` — BORDERS, RADIUS, BORDER
- `layout.ts` — LAYOUT (content widths, page padding)
- `zIndex.ts` — ZINDEX (header=40, drawer=50, dialog=60, toast=70)

When you need a new design value: add it to the relevant ion file, export from `1-ions/index.ts`, then use it in components. Never define values inline.

---

## Routing

TanStack Router is configured in `frontend/src/router.tsx`.

**Critical: pathless layout routes and `from` param.** The authenticated area uses a pathless layout route with `id: 'app'`. This means TypeScript-facing route paths are prefixed with `/app`:

```ts
// ❌ Wrong — will fail TypeScript
useParams({ from: '/u/$username' })

// ✅ Correct
useParams({ from: '/app/u/$username' })
```

**Route structure:**
- Public (no auth guard): `/`, `/login`, `/signup`, `/about`, `/forgot-password`, `*` (404)
- Authenticated (guarded via `beforeLoad` session check): `/home`, `/explore`, `/settings`, `/u/$username`

---

## Auth

Use `authClient` from `frontend/src/lib/auth.ts` everywhere. Do not create Zustand stores for session state.

```ts
// ✅ Correct — everywhere you need session
const { data: session } = authClient.useSession();
const userId = session?.user?.id;

// ❌ Wrong — don't do this
import { useAuthStore } from '../store/auth.store';
```

`better-auth` v1 does NOT export `bearerClient` from `better-auth/client/plugins`. Do not import it. Cookie-based sessions work without it.

---

## API calls

Use `api` from `frontend/src/lib/api.ts`. Do not call `fetch` directly in components.

Hooks live in `frontend/src/hooks/`:
- `useFeed.ts` — paginated feed
- `usePosts.ts` — posts CRUD + like toggle
- `useUser.ts` — user profile, follow/unfollow
- `useThreads.ts` — thread list/detail
- `useTopics.ts` — topic list/detail

---

## Styling rules

- `cn()` is the ONLY way to merge class names. Import from `../../lib/utils` (which re-exports from `@pars/ui`).
- No inline `style={{}}` unless dealing with dynamic values impossible to express as classes (e.g., `backgroundImage` from a URL).
- No CSS modules.
- No `@apply` in CSS files.
- All Tailwind classes must be statically analyzable (no template literals for class names at runtime).

---

## Code style

- **Arrow functions everywhere.** No `function` declarations.
- **No comments in normal cases.** Only add a comment when the WHY is non-obvious: a hidden constraint, a workaround, an invariant that would surprise a reader. Never describe what the code does.
- **No docstrings or multi-line comment blocks.**
- **TypeScript strict mode.** No `any`. No non-null assertions (`!`) — use conditional rendering or optional chaining instead.
- **Biome enforces a11y rules:** Interactive elements must be `<button>` or proper role elements, not plain `<div>` with click handlers.
- Import order: Biome auto-organizes alphabetically on commit — don't fight it.
- **Diagnose before fixing.** Read the relevant code and trace the actual root cause before making changes. Never try random edits hoping one sticks.
- **After any frontend change:** run `bun run build` then `bun run lint` from `frontend/`. Fix all errors before considering the task done.

---

## Git / pre-push hooks

Husky runs on `git push`:
1. Backend (`backend-express` only — the paused `backend-nestjs` block is commented out, see
   "NestJS + MongoDB (paused)"): `tsc --noEmit` then `bun build`
2. Frontend: `tsc -b && vite build`

**The pre-push hook WILL fail if there are type errors.** Fix them before pushing. The frontend build also runs Biome lint-staged on commit.

**Commit style:** Conventional commits — `feat:`, `fix:`, `refactor:`, `chore:`. One clear sentence explaining why, not what.

---

## Backend patterns

- **Routes** are thin — delegate logic to services. Services, DTOs, and repository
  interfaces/implementations live in `packages/db-adapters/`, not in `backend-express/` itself.
- Services are plain framework-agnostic classes that depend on a repository *interface*, not a
  concrete database. `backend-express/src/database/container.ts` picks the Postgres or Mongo
  implementation at boot based on `DATABASE_DRIVER` (Mongo is the paused path — see above).
- **Session auth:** `backend-express/src/middleware/session.middleware.ts` protects authenticated
  routes; the authed user is attached to the request.
- **Roles:** `backend-express/src/middleware/roles.middleware.ts` for elevated actions (admin/moderator).
- Repositories project only the public-facing fields (e.g. `PublicUser`) — never return password
  hashes or internal fields.

### API endpoint reference

All routes are prefixed `/api/` via the global prefix set in `main.ts`.

**Users** (`/api/users`)
- `GET /` — paginated list (`?page&limit`)
- `GET /me` — own profile (auth required)
- `GET /:id` — profile by id or username
- `PATCH /me` — update displayName / bio (`PatchUserRegularDto`)
- `PATCH /me/important` — update username / email, requires currentPassword (`PatchUserImportantDto`)
- `PATCH /me/password` — change password (`PatchUserPasswordDto`)
- `DELETE /me` — delete own account
- `DELETE /:id` — admin: delete any account
- `POST /:id/follow` — follow a user
- `DELETE /:id/follow` — unfollow a user
- `GET /:id/followers` — paginated followers list
- `GET /:id/following` — paginated following list

**Posts** (`/api/posts`)
- `GET /` — paginated list
- `GET /:id` — single post
- `POST /` — create post (`CreatePostDto`)
- `PATCH /:id` — edit post (`PatchPostDto`, owner or admin)
- `DELETE /:id` — delete post (owner or admin)
- `POST /:id/like` — toggle like

**Threads** (`/api/threads`)
- `GET /` — list (`?page&limit&topicId`)
- `GET /:id` — single thread
- `POST /` — create thread
- `PATCH /:id` — edit thread (owner or admin)
- `DELETE /:id` — delete thread (owner or admin)

**Topics** (`/api/topics`)
- `GET /` — list (default limit 50)
- `GET /:id` — single topic
- `POST /` — create (moderator/admin only)
- `PATCH /:id` — edit (moderator/admin only)
- `DELETE /:id` — delete (admin only)

**Feed** (`/api/feed`)
- `GET /` — chronological feed for the authed user (auth required, paginated)

**Search** (`/api/search`)
- `GET /?q=&type=posts|users|topics&page=&limit=` — full-text search across posts, users, or topics
- `GET /?q=&type=semantic&limit=` — vector similarity search over posts via pgvector. Postgres only
  (501 under `DATABASE_DRIVER=mongo`); requires `OPENAI_API_KEY` to be set (503 otherwise)

**Media** (`/api/media`)
- `POST /avatar` — upload avatar image (`multipart/form-data`, field name: `file`)
- `POST /background` — upload profile background image (`multipart/form-data`, field name: `file`)
- `DELETE /:id` — delete a media record and its file

Media files are stored locally at `backend-express/media/{avatar,backgroundImage}/`. Allowed types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`. Returned URL format: `/media/{subdir}/{filename}`. There is no CDN or S3 by default — files are served directly via `express.static` (`backend-express/src/app.ts`), outside the `/api` prefix.

### Database migrations (Drizzle Kit)

The Drizzle schema, `drizzle.config.ts`, and migration SQL live in `packages/db-adapters/` (shared across both backends), not in `backend-express/`.

```bash
cd packages/db-adapters
bunx drizzle-kit generate   # generate migration SQL from schema changes
bunx drizzle-kit migrate    # apply pending migrations to the database
bunx drizzle-kit studio     # open Drizzle Studio (browser DB GUI)
```

Or from repo root: `bun run db:generate` / `bun run db:migrate` / `bun run db:studio`.
Or from `backend-express/` (or the paused `backend-nestjs/`): `bun run db:generate` etc. (proxies into `../packages/db-adapters`).

Run `generate` after any schema change in `packages/db-adapters/src/schema/`, then `migrate` to apply.

---

## Environment variables

### Backend (copy `backend-express/.env.example` → `backend-express/.env`, same for the paused `backend-nestjs/`)
```
DATABASE_DRIVER=postgres                # or 'mongo' (paused path) — picks the repository implementation
DATABASE_URL=postgresql://user:password@localhost:5432/pars   # required when DATABASE_DRIVER=postgres
MONGO_URL=mongodb://localhost:27017/pars_dev?replicaSet=rs0   # required when DATABASE_DRIVER=mongo
SESSION_SECRET=change-me-in-production-32-chars!!
CORS_ORIGIN=http://localhost:5173
REDIS_URL=redis://localhost:6379        # optional — defaults to localhost:6379
STORAGE_DRIVER=local                    # or 's3' — see storage section below
BUCKET_NAME= / AWS_ENDPOINT_URL_S3= / AWS_ACCESS_KEY_ID= / AWS_SECRET_ACCESS_KEY= / S3_PUBLIC_URL=
OPENAI_API_KEY=                         # optional — enables real semantic search + post embeddings
```

`DATABASE_DRIVER` defaults to Postgres when unset. The Mongo path (paused — see "NestJS + MongoDB (paused)" above) needs `database-mongodb/`'s docker-compose running first (single-node replica set — required for the Mongo repositories' cascade-delete transactions), or a real Atlas cluster for a deployed instance (see the free-tier checklist below).

`OPENAI_API_KEY` is optional and costs real money per call when set — leave it empty for local dev/tests. Without it, `embedText()` (`packages/db-adapters/src/search/embeddings.ts`) silently no-ops: posts are created normally, they just don't get an embedding, and `GET /api/search?type=semantic` returns 503. With it set, posts get a real `text-embedding-3-small` embedding on create/edit, and semantic search does a real pgvector cosine-similarity query against the existing `embedding vector(1536)` columns. Postgres only — self-hosted MongoDB has no native vector search, so `type=semantic` returns 501 under `DATABASE_DRIVER=mongo`.

`S3_PUBLIC_URL` (and the other `AWS_*` vars) are generically named — despite the Tigris-flavored default fallback in `s3.storage.provider.ts`, they work with any S3-compatible provider (Cloudflare R2, Backblaze B2, Tigris, real AWS S3) by pointing `AWS_ENDPOINT_URL_S3` at that provider's endpoint.

### Free-tier deployment checklist (nothing here can be created on your behalf)

If deploying `backend-express` (or the paused `backend-nestjs`) somewhere that isn't local Docker,
these need a human to sign up and paste the resulting values into `.env` locally or `fly secrets set`
for a deployed instance — see each backend's `.env.example` for exactly which var each value goes in:

1. **Postgres** — create a project at [neon.tech](https://neon.tech) (free tier, pgvector built in) → copy its connection string into `DATABASE_URL`.
2. **MongoDB** (paused path, only if reactivating the Mongo driver) — create a free M0 cluster at [MongoDB Atlas](https://www.mongodb.com/atlas) → copy its connection string into `MONGO_URL`.
3. **Media storage** — create a bucket at [Cloudflare R2](https://developers.cloudflare.com/r2) (free tier, S3-compatible — `S3StorageProvider` needs no code changes) → set `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`. Or just leave `STORAGE_DRIVER=local` if persistence across deploys doesn't matter yet.
4. **`OPENAI_API_KEY`** (optional) — only if you want real semantic search rather than the no-op fallback.
5. **The Fly.io app itself** — `backend-express/fly.toml` is ready, but no Fly app has been created yet. Run `fly launch --config backend-express/fly.toml` from the repo root when ready, then `fly secrets set` for each of the values above. (`backend-nestjs/fly.toml` also exists for the paused backend, and `deploy.yml`'s matching deploy job is commented out — see "NestJS + MongoDB (paused)".)

### Frontend

`frontend/env/.env.development` is checked in (nothing secret in it, just a local port number) and
points at `backend-express:3001` — the default for plain `bun run dev:frontend`:
```
VITE_API_BASE_URL=http://localhost:3001
VITE_SOCKET_URL=http://localhost:3001
VITE_GLITCHTIP_DSN=                    # leave empty in development
```

### Frontend, pointed at the paused backend-nestjs instead

`frontend/env/.env.development.nestjs` is checked in (`localhost:3000`) and used by
`bun run dev:frontend-nestjs` (`vite --mode development.nestjs`). Vite's `envDir: './env'` config
picks it up automatically; no changes needed to `api.ts` or `auth.ts`, since both already read
`VITE_API_BASE_URL` at module load. Run both dev servers side by side to compare against the same
seeded data — `bun run dev:frontend` (port 3001, backend-express) vs `bun run dev:frontend-nestjs`
(port 3000, backend-nestjs).

---

## What's NOT done yet (known stubs)

- **ForgotPasswordPage** — UI exists but `authClient.forgetPassword` is stubbed. Backend needs `sendResetPassword` configured in `auth.config.ts`.
- **Search** — backend `/api/search` (including `type=semantic`, Postgres-only) is fully implemented; frontend needs a search input + results view wired to it.
- **SettingsPage** — real account settings form (PATCH /me endpoints exist).
- **Notifications** — the `/notifications` Socket.IO namespace exists on both backends (join/sendToUser), but no REST action triggers a notification yet, and the frontend doesn't listen for one.
- **Real-time feed/presence on the frontend** — both backends run `/feed` and `/presence` Socket.IO namespaces (`VITE_SOCKET_URL` points at them), but the frontend doesn't consume them yet.
- **backend-express Mongo semantic search** — same documented asymmetry as backend-nestjs: self-hosted MongoDB has no native vector search, so `type=semantic` returns 501 under `DATABASE_DRIVER=mongo` on either backend.

---

## Commands

```bash
# From repo root
bun install                            # install all workspaces

# Backend — Express (:3001), the active backend
bun run dev:backend-express            # start dev server
bun run build:backend-express          # production build
bun run test:backend-express           # vitest (real testcontainers, no mocks)

# Frontend
bun run dev:frontend                   # Vite dev server, points at backend-express (default)
cd frontend && bun run build           # production build (also runs tsc)
cd frontend && bun run lint            # Biome lint

# Shared package
cd packages/ui && bun run build        # if needed

# Backend — NestJS (:3000), paused — see "NestJS + MongoDB (paused)" above
bun run dev:backend-nestjs
bun run build:backend-nestjs
bun run test:backend-nestjs
bun run dev:frontend-nestjs            # Vite dev server, points at backend-nestjs
```
