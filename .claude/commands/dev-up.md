---
description: Boot the local stack — database, backend, frontend — and verify health
---

Bring up the local dev stack. Arguments (optional, space-separated): `mongo` to use the MongoDB
driver instead of Postgres, `express` to run backend-express instead of backend-nestjs.

Requested variant: "$ARGUMENTS"

## Steps

1. **Database** (skip any step whose service is already up — check first, don't restart):
   - Postgres (default): `docker compose up -d` in `database-postgres-pgvector/`, wait until
     `docker compose ps` reports healthy/running.
   - Mongo (`mongo` arg): `docker compose up -d` in `database-mongodb/` — it's a single-node
     replica set; give it a few seconds to elect a primary before starting the backend.
2. **Migrations** (Postgres only): `bun run db:migrate` from the repo root. Mongo needs none.
3. **Backend**: from the repo root, run in the background —
   - default: `bun run dev:backend-nestjs` (port 3000)
   - `express` arg: `bun run dev:backend-express` (port 3001)
   If the `mongo` arg was given, the backend needs `DATABASE_DRIVER=mongo` in its `.env` — you
   cannot read or edit that file (it's protected), so tell the user to check it themselves if the
   backend fails to connect.
4. **Health check**: curl `http://localhost:<port>/api/auth/get-session` until it answers with
   any HTTP status (200/401 both mean alive). Tail the dev-server log on failure instead of
   guessing.
5. **Frontend**: in the background — `bun run dev:frontend` (against nestjs) or
   `bun run dev:frontend-express` (against express). Vite serves on 5173.
6. **Report**: list what's running — DB container, backend port, frontend URL — and anything that
   failed with the relevant log lines.
