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
- Phase 1 (naive version): **done** 2026-12-28. It oversold in all 6 recorded runs: 14 to 110 tickets too many.
  Numbers and how to repeat the test: `docs/results/phase-1.md`.
- Phase 2 (correct version): **next**, not started. Goal: exactly 1,000 tickets in every run, with a `remaining`
  counter and one transaction (ADR 0013).
- Phase 2 next steps:
  1. Empty `winners` first, or the new counter and the old rows will disagree.
  2. Write migration 003: `remaining` on `events` plus `CHECK (remaining >= 0)`. The existing event row and
     `src/db/seed.ts` both need a value for it.
  3. Decide how two simultaneous requests from one user get the same ticket (ADR 0009), and write the ADR.
  4. Change the buy endpoint to one transaction on one client: guarded UPDATE, then insert.
  5. Prove it with the same k6 routine. Pass = exactly 1,000 rows, `remaining` = 0, no user with two tickets.
     From migration 003 on, a reset must also set `remaining` back to 1,000.
- For Phase 3a: there is no `seed:prod` yet, and the prod database starts empty.
- The buy endpoint's URL is `/api/events/:eventId/tickets` (the `/api` prefix is newer than ADR 0008).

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
│   │   └── k6/loadtest.ts    k6 benchmark: 2,000 requests/s for 5 s on the buy endpoint, run from the host
│   ├── docs/adr/             Architecture Decision Records (index: README.md)
│   ├── docs/results/         load test results per phase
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
| Later | Two DigitalOcean Droplets in Singapore (Phase 3a, ADR 0021), Cloudflare domain, Redis or Nginx only if data shows the need |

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
Load test from the host (the backend must be running). Empty `winners` before each run (this deletes all winner rows)
and count it after, because k6 cannot see an oversell:
```powershell
'TRUNCATE winners;' | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
k6 run src/k6/loadtest.ts
'SELECT count(*) FROM winners;' | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```
```bash
echo 'TRUNCATE winners;' | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
k6 run src/k6/loadtest.ts
echo 'SELECT count(*) FROM winners;' | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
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
- Load test: 0006 (benchmark and targets), 0007 (what counts as a failure), 0019 (separate machine), 0021 (Droplets)
- Migrations: 0014, 0015. Applied files are frozen: a change goes in a new numbered file.
- Docker, secrets, ports: 0016, 0017, 0018
- Imports: 0020 (relative with `.js`, no `@/` alias)

When a decision is made or changed, add a new ADR (never rewrite an accepted one) and update the index.

Schema choices with no ADR (2026-12-24):
- `ticket_id` defaults to `gen_random_uuid()`, because `uuidv7()` would expose the creation time.
- `events.id` has no default: the seed inserts a fixed UUID so k6 knows the URL.
- No `ON DELETE CASCADE` on `winners.event_id`: an event with winners cannot be deleted by accident.

## Known issues (open only; delete an entry once it is fixed)
1. **The buy endpoint oversells under load.** Expected in Phase 1 (ADR 0012); Phase 2 fixes it.
2. **Two simultaneous requests from the same user:** the second can get a 500 (unique violation 23505) instead of the
   same ticket. Phase 2 fixes it (ADR 0009).
3. **About 2% of k6 requests fail on the laptop** with a closed connection. Docker Desktop's port forwarding is the
   likely cause, not confirmed. Check again in Phase 3a.
