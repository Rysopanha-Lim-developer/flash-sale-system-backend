# 0004. Use raw `pg` with hand-written SQL in Phases 1 and 2; choose an ORM after Phase 2

- Status: Accepted
- Date: before Phase 1 (exact day not recorded)
- Phase: 1-2

## Context

The core lesson of Phases 1 and 2 is the race condition (Phase 1) and the transaction fix (Phase 2).
An ORM hides the SQL that runs, which makes it harder to see exactly where the check and the write happen
and how they are grouped in a transaction.

## Decision

Use `pg` (node-postgres) with hand-written SQL in Phases 1 and 2. Choose between Prisma and Drizzle after
Phase 2, once the logic is correct.

## Consequences

- The race condition and the fix are visible line by line in the code.
- Query results are untyped by default; types must be written by hand.
- `pg` does not read `POSTGRES_PASSWORD_FILE`, so the app must read the secret itself
  (see [0017](0017-db-password-from-docker-secret-file.md)).
- Moving to an ORM after Phase 2 means rewriting the data access layer. That rewrite is accepted as part of the plan.
