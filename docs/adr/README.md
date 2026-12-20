# Architecture Decision Records

Each file records one decision: the context, the decision and its consequences. Format and rules:
[0001](0001-record-architecture-decisions.md).

## Decisions

| # | Decision | Status | Phase |
|---|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted | all |
| [0002](0002-measure-first-build-simplest-version.md) | Build simplest, measure, fix only what data shows | Accepted | all |
| [0003](0003-technology-stack.md) | Technology stack | Accepted | all |
| [0004](0004-raw-pg-before-orm.md) | Raw `pg` in Phases 1-2, ORM after | Accepted | 1-2 |
| [0005](0005-v1-business-rules-and-scope.md) | v1 business rules and scope | Accepted | 0 |
| [0006](0006-load-benchmark-and-targets.md) | Load benchmark and targets | Accepted | 0 |
| [0007](0007-status-codes-and-failure-definition.md) | Status codes and failure definition | Accepted | 0 |
| [0008](0008-buy-endpoint-design.md) | `POST /events/{eventId}/tickets` | Accepted | 0 |
| [0009](0009-idempotent-retries-same-ticket.md) | A retrying winner gets the same ticket | Accepted | 0, 2 |
| [0010](0010-data-model-v1-events-and-winners.md) | Data model v1: `events` and `winners` | Accepted | 0, 1 |
| [0011](0011-ticket-limit-counted-in-database.md) | Ticket limit counted in the database | Accepted | all |
| [0012](0012-phase-1-count-winner-rows.md) | Phase 1: count rows, then insert | Accepted (Phase 1 only) | 1 |
| [0013](0013-phase-2-remaining-counter-column.md) | Phase 2: guarded atomic `remaining` counter | Accepted (to build) | 2 |
| [0014](0014-migrations-own-runner-and-tracking-table.md) | Migrations: own runner, `schema_migrations` | Accepted | 1 |
| [0015](0015-normalize-line-endings-before-hashing.md) | Normalize CRLF to LF before hashing | Accepted | 1 |
| [0016](0016-docker-multi-stage-build-and-dev-watch.md) | Docker multi-stage build and dev watch | Accepted | setup |
| [0017](0017-db-password-from-docker-secret-file.md) | DB password from a Docker secret file | Accepted (app side to build) | setup, 1 |
| [0018](0018-dev-only-postgres-port.md) | Postgres port published in dev only | Accepted | setup |
| [0019](0019-separate-machine-for-load-tests.md) | Load tests on a separate machine | Accepted | 3a, 4 |

## Open decisions (no ADR yet)

Write an ADR for each one when it is made.

| Decision | Decide at | Why then |
|---|---|---|
| Prisma or Drizzle | After Phase 2 | An ORM fits once the logic is correct |
| Idempotency-keys table, or the unique constraint only | Phase 2 | Depends on how retries behave in the correct version |
| `@/*` alias at runtime (`node dist` cannot resolve it) | Before Phase 3a | Only the prod image runs `node dist` |
| VM tier and region | Phase 3a | Needed only when deploying for measurement |
| Redis gatekeeper or in-memory pre-check | Phase 3b, only if data points to it | Not a given |
| Queue and async writes | Phase 3b, only if data points to it | Not a given |
| Nginx | Phase 3b or 4, only if needed | Not a given |
| Rate limiting design | Phase 3b or 4 | Conflicts with single-IP k6 traffic and users without login |
| Real auth and the `users` table | Phase 4 | Out of scope for v1 |
| `.gitattributes` with `eol=lf` | When a `.sh` script runs in a container, or a machine without `autocrlf` commits | See [0015](0015-normalize-line-endings-before-hashing.md) |
| Apply `127.0.0.1:5432:5432` | Any time | See [0018](0018-dev-only-postgres-port.md) |
