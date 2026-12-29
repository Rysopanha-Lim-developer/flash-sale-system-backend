# 0014. Schema migrations: numbered SQL files, own runner, `schema_migrations` tracking table

- Status: Accepted (runner built 2026-12-25)
- Date: 2026-12-18 (tracking table designed 2026-12-19, runner steps 2026-12-21, where it runs 2026-12-22)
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

### Runner steps

1. Connect to Postgres by creating the pool.
2. Create `schema_migrations` if it does not exist.
3. Read the migration file names from the folder into an array, sorted by name.
4. Load the applied file names and checksums from `schema_migrations` into memory.
5. Pass 1, check only: loop over all the files. Read, normalize line endings, hash, then look the file up by its
   name. Keep the name, normalized SQL and checksum of each new file in an array. Nothing is applied in this pass.

   | Name in the table? | Same checksum? | Action |
   |---|---|---|
   | No | Nothing to compare | New file: add it to the array for pass 2 |
   | Yes | Yes | Already applied: skip it |
   | Yes | No | Edited after it ran: stop, exit code 1, nothing is applied |

6. Pass 2, apply only: starts only if pass 1 found no edited file. Loop over the array and apply each new file in
   its own transaction, on one client from `pool.connect()`:
   - Success: `BEGIN`, run the normalized SQL, insert the file name and checksum, `COMMIT`,
     `client.release()`, print "applied" and the file name, go to the next file.
   - Failure: `ROLLBACK`, print the file name and the Postgres error, `client.release()`, stop the loop.
7. After pass 2, or after the first failure, close the pool with `pool.end()` and exit. Exit code 0 means every
   file passed, including "nothing to apply". Exit code 1 means any failure: an edited file, an SQL error or no
   connection.

My first design was one pass (check and apply in the same loop). An AI assistant (Claude) suggested two passes and
explained the trade-off, and I switched. One pass is simpler, but it can apply a new file
before it finds an edited one, for example when a teammate's branch adds `002` late and `003` was already
applied and then edited.

### Where it runs

- The runner runs inside the backend container, in development and in production. In development:
  `docker compose exec backend npm run migrate`.
- I chose the container over running it on my laptop because it is the closest to production, and Compose already
  gives that container the database settings and the password secret. In production the Postgres port is not
  published, so only containers on the Docker network can reach it.
- The database host comes from `POSTGRES_HOST`, which Compose sets to `postgres`. `NODE_ENV` cannot decide it:
  a script on the laptop and the dev container are both development but need different hosts.
- Migration files live in `src/db/migrations/`. Compose watch already syncs `./src`, so a new file reaches the dev
  container without a rebuild. `tsc` ignores `.sql` files, so the prod stage of the Dockerfile copies them:
  `COPY src/db/migrations ./dist/db/migrations`.
- The runner starts after Postgres is ready, because the backend waits for `condition: service_healthy`.

## Consequences

- The production image has no `tsx`, so production needs its own npm script that runs the compiled runner with
  `node`.
- The backend container must be running before `docker compose exec` can start the runner.
- I own and must maintain the runner code, including transactions and checksum checks.
- An edited applied file is caught instead of silently drifting.
- If any applied file was edited, the runner changes nothing in the app tables.
- Two passes do not prevent SQL errors. If a new file fails in pass 2, the new files before it stay applied and
  recorded, and the next run skips them.
- The runner needs a second loop and an array of new files.
- Known gap: pass 1 goes over files, not rows, so an applied file deleted from the folder is not noticed.
- The checksum depends on bytes, so line endings must be normalized first
  (see [0015](0015-normalize-line-endings-before-hashing.md)).
