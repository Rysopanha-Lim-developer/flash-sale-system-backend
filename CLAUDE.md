# Flash Sale System: backend

Learning project. Concert ticket rush: **1,000 tickets, 10,000 users arriving at once**. v1 is backend only.
Goal: sell exactly 1,000 tickets, then prove it with k6 load tests before and after each fix.
Portfolio story: "I found the bottleneck and fixed it", backed by numbers.

## How to work in this repo
- Build the simplest version, measure it, then fix only what the measurement shows. Redis, queues, rate limiting
  and Nginx come in only after a k6 run shows the problem they solve.
- Correctness before speed. "Never more than 1,000 tickets sold" has no tolerance.
- Check version-specific behaviour against current docs: Node 26, Express 5, TypeScript 7, Postgres 18, k6.

## Current phase (as of 2026-12-28)
- **Sprint 2026-12-28 to 2027-01-10.** Finish line: Phase 3 (3a and 3b) plus the README with the numbers.
  Phase 1 by 12-29, Phase 2 proven by 01-02, 3a by 01-04, 3b by 01-06, README by 01-08, then buffer.
  Out of the sprint: login, bot protection, monitoring, backups, frontend, ORM.
- Phase 0 (requirements): **done** 2026-12-14.
- Phase 1 (naive version): **in progress** since 2026-12-17 (migration design first, code from 2026-12-23).
  Done: the DB pool, the migrations (applied on the dev database), the seed and the buy endpoint.
  **Next: the k6 benchmark script** (step 7).
- Phase 1 goal: Express + Postgres in Docker Compose, one buy endpoint that counts winner rows and then inserts
  (two separate steps). Run k6 and show that it **oversells**. That is the "before" result.
- Phase 1 next steps:
  1. ~~Install `pg` and `@types/pg`, write `src/db/db.ts`~~ **Done 2026-12-23** (`120aeab`).
  2. ~~Write `001_create_events.sql` and `002_create_winners.sql`~~ **Done 2026-12-24** (`a00658d`). Applied on the
     dev database 2026-12-26.
  3. ~~Write the runner `src/db/migrate.ts` (steps in ADR 0014) and its npm scripts~~ **Done 2026-12-25**: `migrate`
     (tsx, dev) and `migrate:prod` (`node dist/db/migrate.js`). Tested on temporary databases in the dev container and
     the prod image.
  4. ~~Seed one event (separate from migrations)~~ **Done 2026-12-26**: `src/db/seed.ts`, npm script `seed`. Fixed
     UUID, `ON CONFLICT (id) DO NOTHING`, so it is safe to run twice. No `seed:prod` yet: add it in Phase 3a, where
     the database starts empty.
  5. ~~Check on the dev database~~ **Done 2026-12-26**: the three tables exist, a second `migrate` applies nothing,
     a second `seed` leaves one event. (Prod image checked 2026-12-25: `migrate:prod` applies both files.)
  6. ~~Build the buy endpoint~~ **Done 2026-12-28** (`8be5743`): `POST /api/events/:eventId/tickets` in `src/index.ts`
     (the `/api` prefix is newer than ADR 0008). Tested one request at a time, including 999, 1,000 and 1,001 sold.
     Not tested with simultaneous requests: that is step 7.
  7. Write the Phase 1 k6 script (arrival-rate executor) and check the DB for overselling.

## Repo layout
Two separate git repos sit side by side. There is no root repo and no shared compose file.
```
Flash-sale-system/
├── backend/                  <- this repo (remote: origin/main)
│   ├── src/
│   │   ├── index.ts          Express 5 app: GET /api and the buy endpoint, port 3000 (hard-coded)
│   │   ├── db/db.ts          the shared `pg` Pool (default export)
│   │   ├── db/migrate.ts     migration runner (`npm run migrate` / `migrate:prod`)
│   │   ├── db/seed.ts        inserts the one event, fixed UUID (`npm run seed`)
│   │   ├── db/migrations/    numbered SQL files: 001_create_events, 002_create_winners
│   │   └── k6/loadtest.ts    k6 warm-up script (GET /api), run from the host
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
        |  src/db/db.ts (pg Pool, used by index.ts)
        v
[postgres container] postgres:18.7-alpine3.24, backend reaches it at postgres:5432 (compose network)
   dev only: also published to the host on 127.0.0.1:5432 (this machine only)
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
Dev (Compose merges `compose.yaml` + `compose.override.yaml` automatically; `--watch` syncs `src` edits
and restarts the backend):
```powershell
docker compose up --build --watch
```
```bash
docker compose up --build --watch
```
Prod build:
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
Seed the event (after migrating; safe to repeat):
```powershell
docker compose exec backend npm run seed
```
```bash
docker compose exec backend npm run seed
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

## Decisions: read the ADR, don't guess
Decisions live in `docs/adr/`, one per file (index: `docs/adr/README.md`, format: ADR 0001). They are not repeated
here, so open the matching ADR before you write or review code:
- Buy endpoint: 0005 (rules), 0007 (status codes), 0008 (URL and input), 0009 (retries), 0012 (Phase 1 count, then insert)
- Tables and the ticket limit: 0010, 0011, 0013 (Phase 2 counter)
- Load test: 0006 (benchmark and targets), 0007 (what counts as a failure), 0019 (separate machine)
- Migrations: 0014, 0015. Applied files are frozen: a change goes in a new numbered file.
- Docker, secrets, ports: 0016, 0017, 0018
- Imports: 0020 (relative with `.js`, no `@/` alias)

When a decision is made or changed, add a new ADR (never rewrite an accepted one) and update the index.

Schema choices with no ADR (2026-12-24):
- `ticket_id` defaults to `gen_random_uuid()`, because `uuidv7()` would expose the creation time.
- `events.id` has no default: the seed inserts a fixed UUID so k6 knows the URL.
- No `ON DELETE CASCADE` on `winners.event_id`: an event with winners cannot be deleted by accident.

## Known issues (open only; delete an entry once it is fixed)
1. **The k6 script is a warm-up, not the benchmark.** It runs 100 VUs for 60 s on `GET /api`. The benchmark in ADR 0006
   needs an arrival-rate executor and its own thresholds (Phase 1 step 7).
