# 0014. Schema migrations: numbered SQL files, own runner, `schema_migrations` tracking table

- Status: Accepted
- Date: 2026-12-18 (tracking table designed 2026-12-19)
- Phase: 1

## Context

Phase 1 needs tables from the first run, and every database (local, server, teammates) must end up with the
same schema. Options considered (2026-12-17/18): Postgres init scripts, a tool such as dbmate, or my own runner.
Init scripts in `/docker-entrypoint-initdb.d` run only when the data folder is empty, so they cannot apply a new
file to an existing database.

A migration tool must: run files in order, apply only new ones, commit each file together with its tracking
record in one transaction, and stop at the first failure.

## Decision

- Migrations are numbered SQL files (`001_...sql`, `002_...sql`), applied once each, in order, by my own
  migration runner file written in TS, run with `npm run migrate`.
- I chose my own runner over dbmate because dbmate hides the tracking logic, and I want to see and write it
  myself. Only the runner is thrown away when an ORM arrives after Phase 2. Outside a learning project, dbmate
  would be the better pick: it already does transactions per file, rollback and waiting for the database.
- The migration is recorded in the table named `schema_migrations` in the same database (and pgdata volume) as the app tables:

| Column | Type | Why |
|---|---|---|
| `file_name` | `text`, primary key | Full file name, not the `001` prefix. Renaming an applied file re-runs it and fails loud ("already exists"). A prefix-only key could silently skip a second `003_` file. `text` keeps the leading zeros |
| `file_checksum` | `text`, not null | SHA-256 hash (64-character hex) of the normalized file content. A mismatch means an applied file was edited: the runner stops with exit code 1 and never reapplies it |
| `applied_at` | `timestamptz`, not null, default `now()` | The database clock is the single source of truth; `now()` returns the start of the file's transaction |

- Applied files are frozen. A change goes in a new file, for example `003_add_ticket_counter_to_events.sql`.
  Exception: a file that only ran on my local database and was never pushed may be edited, then the local
  database is reset.
- Migrate (structure), seed (starting data) and reset (clear winner rows) are separate jobs.
- Naming: `schema_migrations` (same name dbmate uses), singular snake_case columns, `_at` for timestamps.

## Consequences

- I own and must maintain the runner code, including transactions and checksum checks.
- An edited applied file is caught instead of silently drifting.
- The checksum depends on bytes, so line endings must be normalized first
  (see [0015](0015-normalize-line-endings-before-hashing.md)).
