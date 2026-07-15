---
name: db-migration
description: Procedure for ANY database schema change in Pars — adding a column,
  table, index, or field, altering types, or anything involving Drizzle
  migrations. Use whenever the user says "add a column", "new table", "store X
  on posts/users", "add an index", "schema change", or "migration" — even if
  they describe the feature rather than the schema ("posts should remember their
  edit history"). The repo runs Postgres AND Mongo behind one interface, and
  migrations only exist on the Postgres side.
---

# Changing the database schema

The Drizzle schema is shared infrastructure in `packages/db-adapters/` — both backends consume
it. Mongo has no migrations, so every schema change also raises the question "what does the
Mongo adapter do about this?".

## Step 1: Edit the schema source

Change `packages/db-adapters/src/schema/*`. Never touch `packages/db-adapters/drizzle/*.sql` or
`drizzle/meta/` by hand — they're drizzle-kit output, and hand-edits desync the migration
journal (a hook blocks this anyway).

## Step 2: Generate, then READ the SQL

```bash
bun run db:generate   # from repo root
```

Open the newly generated SQL file before applying it. Check for:

- **Destructive statements** (`DROP COLUMN`, `DROP TABLE`, type narrowing) — confirm with the
  user before applying anything that loses data.
- **NOT NULL on an existing table without a default** — fails on non-empty tables; add a default
  or backfill.
- Naming drizzle-kit chose (it's generated — verify it matches intent).

## Step 3: Apply

```bash
bun run db:migrate    # needs the postgres docker-compose from database-postgres-pgvector/ up
```

## Step 4: The Mongo mirror question

Postgres migrations don't touch Mongo. For every schema change, decide explicitly:

- New field/collection → update the Mongo repository's document shape and any index it needs
  (created in code, not migrations).
- Changed constraint/relation → the Mongo adapter enforces it in repository code (e.g. its
  cascade-delete transactions); mirror the rule there.
- Postgres-only features (pgvector `embedding` columns) → fine to skip, but say so out loud in
  the summary — the asymmetry should be a documented decision, not an accident.

## Step 5: Ripple check

- New sensitive field? Keep it OUT of public projections (`PublicUser` pattern) in BOTH
  repository implementations.
- Field feeds the API? Follow the new-feature skill for the service/DTO/routing work.
- Typecheck both backends afterwards — schema types propagate everywhere:
  `bunx tsc --noEmit` in `backend-nestjs/` and `backend-express/`.
