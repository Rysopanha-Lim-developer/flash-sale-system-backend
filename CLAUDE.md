# Flash Sale System: backend

Learning project. Concert ticket rush: **1,000 tickets, 10,000 users arriving at once**. v1 is backend only.
Goal: sell exactly 1,000 tickets, then prove it with k6 load tests before and after each fix.
Portfolio story: "I found the bottleneck and fixed it", backed by numbers.

## How to work in this repo
- Build the simplest version, measure it, then fix only what the measurement shows. Redis, queues, rate limiting
  and Nginx come in only after a k6 run shows the problem they solve.
- Correctness before speed. "Never more than 1,000 tickets sold" has no tolerance.
- Check version-specific behaviour against current docs: Node 26, Express 5, TypeScript 7, Postgres 18, k6.

## Current phase (as of 2026-12-25)
- Phase 0 (requirements): **done** 2026-12-14.
- Phase 1 (naive version): **in progress** since 2026-12-17 (migration design first, code from 2026-12-23).
  Done: the DB pool, the first two migration files and the migration runner. **Next: run `migrate` on the dev
  database, then the seed** (step 4). The Express app is still the "hello" scaffold and does not use the pool yet.
- Phase 1 goal: Express + Postgres in Docker Compose, one buy endpoint that counts winner rows and then inserts
  (two separate steps). Run k6 and show that it **oversells**. That is the "before" result.
- Phase 1 next steps:
  1. ~~Install `pg` and `@types/pg`, write `src/db/db.ts`~~ **Done 2026-12-23** (`120aeab`).
  2. ~~Write `001_create_events.sql` and `002_create_winners.sql`~~ **Done 2026-12-24** (`a00658d`). Passed a dry run
     in psql (rolled back), so no database has these tables yet.
  3. ~~Write the runner `src/db/migrate.ts` (steps in ADR 0014) and its npm scripts~~ **Done 2026-12-25**: `migrate`
     (tsx, dev) and `migrate:prod` (`node dist/db/migrate.js`). Tested on temporary databases in the dev container and
     the prod image; not run on the dev database yet.
  4. Seed one event (separate from migrations).
  5. Check on the dev database: `\dt` shows `events`, `winners` and `schema_migrations`; a second run applies nothing.
     (Prod image checked 2026-12-25: it builds and `migrate:prod` applies both files.)
  6. Build `POST /events/:eventId/tickets`.
  7. Write the Phase 1 k6 script (arrival-rate executor) and check the DB for overselling.

## Repo layout
Two separate git repos sit side by side. There is no root repo and no shared compose file.
```
Flash-sale-system/
├── backend/                  <- this repo (remote: origin/main)
│   ├── src/
│   │   ├── index.ts          Express 5 app: cors + json, GET / only, port 3000 (hard-coded)
│   │   ├── db/db.ts          the shared `pg` Pool (default export)
│   │   ├── db/migrate.ts     migration runner (`npm run migrate` / `migrate:prod`)
│   │   ├── db/migrations/    numbered SQL files: 001_create_events, 002_create_winners
│   │   └── k6/loadtest.ts    k6 warm-up script (GET /), run from the host
│   ├── docs/adr/             Architecture Decision Records (index: README.md)
│   ├── secrets/db_password.txt   Postgres password (git- and docker-ignored)
│   ├── .env                  POSTGRES_USER, POSTGRES_DB (git- and docker-ignored)
│   ├── compose.yaml          services: backend + postgres, volume pgdata, secret db_password
│   ├── compose.override.yaml dev: build target `dev`, port 3000:3000, `npm run dev`
│   ├── compose.prod.yaml     prod: build target `prod`
│   ├── Dockerfile            multi-stage: base -> dev (tsx watch) / prod (tsc build, node dist)
│   ├── tsconfig.json         strict, nodenext, rootDir src -> outDir dist
│   └── package.json          ESM ("type": "module")
└── frontend/                 separate repo, untouched create-next-app scaffold (out of scope for v1)
```

## How the pieces connect
```
host: k6 run src/k6/loadtest.ts
        |  http://localhost:3000
        v
[backend container]  node:26.15.0-alpine3.25, workdir /app-backend
   npm run dev -> tsx watch src/index.ts
   env: POSTGRES_HOST=postgres, POSTGRES_PORT=5432, POSTGRES_DB, POSTGRES_USER,
        POSTGRES_PASSWORD_FILE=/run/secrets/db_password
        |  src/db/db.ts (pg Pool; index.ts does not import it yet)
        v
[postgres container] postgres:18.7-alpine3.24, backend reaches it at postgres:5432 (compose network)
   dev only: also published to the host as 5432:5432 on all interfaces (Known issues #4)
   data: volume pgdata -> /var/lib/postgresql (the right mount path for Postgres 18)
   healthcheck: pg_isready; backend waits for service_healthy
```

## Stack (versions from the files)
| Area | Choice |
|---|---|
| Runtime | Node 26.15 (Alpine image) |
| Server | Express ^5.3, cors |
| Language | TypeScript ^7.0 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`) |
| Dev runner | tsx watch |
| Database | PostgreSQL 18.7 (Docker) |
| DB access | raw `pg` ^8.23 with hand-written SQL in Phases 1-2; Prisma or Drizzle chosen after Phase 2 |
| Load test | k6 (TS script, `@types/k6`) |
| Containers | Docker + Compose (dev override, prod file) |
| Later | DigitalOcean Droplets (Phase 3a), Cloudflare domain, Redis or Nginx only if data shows the need |

## Run it
Dev (Compose merges `compose.yaml` + `compose.override.yaml` automatically; `--watch` syncs `src` edits):
```powershell
docker compose up --build --watch
```
```bash
docker compose up --build --watch
```
Prod build (fixed and tested 2026-12-16, see Known issues #1):
```powershell
docker compose -f compose.yaml -f compose.prod.yaml up --build
```
```bash
docker compose -f compose.yaml -f compose.prod.yaml up --build
```
Apply new migrations (the containers must be running; in prod, rebuild the image first or it has no new SQL files):
```powershell
docker compose exec backend npm run migrate
docker compose -f compose.yaml -f compose.prod.yaml exec backend npm run migrate:prod
```
```bash
docker compose exec backend npm run migrate
docker compose -f compose.yaml -f compose.prod.yaml exec backend npm run migrate:prod
```
psql inside the Postgres container (host tools can also use localhost:5432 in dev):
```powershell
docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```
```bash
docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```
Load test from the host (the backend must be running):
```powershell
k6 run src/k6/loadtest.ts
```
```bash
k6 run src/k6/loadtest.ts
```

## Config and secrets
- `.env` feeds Compose variable interpolation (`POSTGRES_DB`, `POSTGRES_USER` are required: `:?` syntax).
- The password lives only in `secrets/db_password.txt` and is mounted at `/run/secrets/db_password`.
- Never commit `.env` or `secrets/`, and never print their values.

## Settled decisions (Phase 0, details in `docs/adr/`)
- 1 ticket per user per event, enforced by the database. Payment simulated, always succeeds. No hold on unpaid tickets.
- Endpoint: `POST /events/{eventUUID}/tickets`, user id in the JSON body (k6-generated ids like `user-1`).
  From Phase 4 the user id comes from a JWT verified with `jose`.
- Status codes: won 200 · sold out 422 (only for sold out) · bad input / invalid UUID 400 · valid UUID but no such event 404.
  A winner who retries gets the **same ticket** back (idempotency by user id).
- Benchmark: 2,000 req/s for 5 s (10,000 requests). Targets: p95 < 1000 ms, p90 < 500 ms, failure rate < 5%.
  Failures = 5xx, 400, 404, timeouts, connection errors. A sold-out 422 is **not** a failure.
- Only the 1,000 winners are stored. The limit is counted in the database (never only in memory).
  - Phase 1: `SELECT count(*) ... WHERE event_id = $1`, compare with 1,000, then insert. Expected to oversell.
  - Phase 2: `remaining` column on `events`, `UPDATE ... SET remaining = remaining - 1 WHERE id = $1 AND
    remaining > 0 RETURNING remaining` in the same transaction as the winner insert, plus `CHECK (remaining >= 0)`.
- Data model v1: `events` (id PK, name); `winners` (user id, ticket id, event id FK). Only winners are stored.
- **Decided 2026-12-16:** in Phases 1-2 the key is the pair **(event_id, user_id)**; `user_id` alone is NOT a PK.
  A separate users table with `user_id` PK comes with login and the later data model (Panha has a draft;
  review it when that phase starts).
- **Decided 2026-12-20:** the winner table is named `winners`, not `users` (renamed before any migration ran),
  so the name `users` stays free for the login table.
- **Decided 2026-12-24:** `ticket_id` defaults to `gen_random_uuid()` (`uuidv7()` would expose the creation time).
  `events.id` has no default: the seed inserts a fixed UUID so k6 knows the URL. No `ON DELETE CASCADE` on
  `winners.event_id`: an event with winners cannot be deleted by accident.

## Migrations (decided 2026-12-18 to 2026-12-22, ADRs 0014-0015)
- Numbered SQL files (`001_...sql`), applied once each, in order, by Panha's own runner, written in TypeScript
  with `pg` and run with `npm run migrate` (not init scripts: those run only on an empty data folder; not dbmate:
  it hides the tracking logic Panha wants to write, and only the runner is thrown away when the ORM arrives).
- Tracking table `schema_migrations`: `file_name` text PK (full name, not the prefix), `file_checksum` text not
  null, `applied_at` timestamptz not null default `now()`. Each file and its tracking row commit in one
  transaction; stop at the first failure.
- Checksum mismatch on an applied file = stop with exit code 1, never reapply. Applied files are frozen:
  changes go in a new file (unpushed local-only files may be edited, then reset the local DB).
- The runner normalizes `\r\n` to `\n` before hashing (SHA-256, hex) and runs the normalized SQL. No `.gitattributes`
  (revisit when a `.sh` runs in a container or a machine without `autocrlf` commits).
- Two passes: check every file first, then apply the new ones. If any applied file was edited, nothing is applied.
- Runs inside the backend container (dev: `docker compose exec backend npm run migrate`). The host comes from
  `POSTGRES_HOST`, never from `NODE_ENV`.
- SQL files live in `src/db/migrations/` (synced by watch in dev, copied by the Dockerfile's prod stage).
- Migrate (structure), seed (starting data) and reset (clear winner rows) are separate jobs.

## ADRs
Decisions are also recorded one per file in `docs/adr/` (format in ADR 0001). When a decision is made or changed, add a new ADR (never rewrite an accepted one) and update the
index in `docs/adr/README.md`.

## Known issues in the current setup (found 2026-12-16)
1. ~~Prod image cannot build~~ **Fixed 2026-12-16:** `builder` stage + `COPY --from=builder /app-backend/dist ./dist`.
   Tested: 263 MB, no typescript/tsx inside, `GET /` returns 200.
2. ~~Dev container doesn't see code edits~~ **Fixed 2026-12-16:** `develop.watch` syncs `./src` (dev override).
   Only active while `docker compose up --watch` runs. `package.json` changes trigger a rebuild.
3. ~~`pg` won't read `POSTGRES_PASSWORD_FILE`~~ **Fixed 2026-12-23:** `src/db/db.ts` reads the secret file itself.
   The unused `POSTGRES_URL` is gone from `.env`.
4. ~~Postgres port not published~~ **Fixed 2026-12-16:** dev override publishes `5432:5432` (all interfaces).
   Panha's call: dev only, prod publishes no DB port. Localhost-only fix (`127.0.0.1:5432:5432`) is written as a
   comment in `compose.override.yaml`, not applied yet.
5. **`@/*` alias (maps to `src/*`) works for `tsc` and `tsx` only.** `tsc` doesn't rewrite it, so
   `node dist/...` fails with "Cannot find package '@/...'" (tested 2026-12-16). **Deferred to before Phase 3a (Panha).**
6. ~~k6 script in the image~~ **Fixed 2026-12-16:** `.dockerignore` lists `./src/k6`; image has no `src/k6` or
   `dist/k6` (tested). Host `tsc` still compiles it into the local `dist/`, which is in `.gitignore` and
   `.dockerignore` (added 2026-12-16).
7. **The k6 script is a warm-up, not the benchmark.** It uses 100 VUs for 60 s on `GET /` with p95 < 500,
   p99 < 1000 and failures < 1%. The Phase 0 benchmark needs an arrival-rate executor (2,000/s for 5 s) and
   the Phase 0 thresholds.
8. `main: index.js` and the `test` script are npm-init placeholders (`nodemon` and `ts-node` removed 2026-12-16).
9. ~~Uncommitted work: `@types/k6`, `src/k6/`, and this file~~ **Resolved:** committed in `cb2035d`.
