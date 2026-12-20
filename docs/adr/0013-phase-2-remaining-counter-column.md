# 0013. Phase 2: a `remaining` counter on `events`, lowered by a guarded atomic UPDATE

- Status: Accepted (to be built in Phase 2)
- Date: 2026-12-14
- Phase: 2

## Context

In Phase 1 the check and the write are separate, so two requests can both take the last ticket
([0012](0012-phase-1-count-winner-rows.md)). The check and the change must happen in one step that Postgres
runs atomically.

## Decision

Option B: add a `remaining` column to `events`, set to 1,000 before the sale. The core statement is:

```sql
UPDATE events
SET remaining = remaining - 1
WHERE id = $1 AND remaining > 0
RETURNING remaining;
```

- `SET remaining = remaining - 1` lowers the number inside the database, not in Node.
- `WHERE id = $1 AND remaining > 0` limits the change to this event and only while tickets are left.
- `RETURNING remaining` sends back the new value. No row returned means sold out: return 422.

It runs in one transaction with the winner insert:

1. If the user already has a ticket, return that ticket ([0009](0009-idempotent-retries-same-ticket.md)).
2. Run the UPDATE. No row returned: return 422.
3. Insert the winner row. If the insert fails, roll back so the counter goes back up.
4. Commit.

Phase 2 also adds the `CHECK (remaining >= 0)` constraint as a second guard.

## Consequences

- Two requests can no longer both take the last ticket: Postgres locks the row during the UPDATE, and the
  second request re-checks `remaining > 0` after the first commits.
- There are now two numbers: the counter (the gate) and the rows (the record of who won). After each k6 run
  check that `remaining = 1000 - count(winners)`. A mismatch means a bug.
- Every request competes for one row (hot row contention). Measure it in Phase 3b before changing anything.
- The behaviour under concurrent updates must be checked against the Postgres docs on transaction isolation
  and explicit locking (Read Committed is the default).
