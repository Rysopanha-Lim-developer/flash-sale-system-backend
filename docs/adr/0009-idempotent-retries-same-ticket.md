# 0009. A winner who retries gets the same ticket back

- Status: Accepted
- Date: 2026-12-14
- Phase: 0 (enforced in Phase 2)

## Context

A double click is already stopped by the unique `(event_id, user_id)` constraint. The real case is a winner
whose response was lost (timeout, dropped connection) and who retries. Returning 422 "sold out" or an error to
someone who already won would be wrong, and creating a second ticket would break the one-ticket rule.

## Decision

- Idempotency is by user ID: if the user already holds a ticket for the event, return that same ticket with 200.
- The unique constraint on `(event_id, user_id)` is the real guard, not the application check.
- If two requests from the same user arrive at once, the second insert fails on the unique constraint. Catch
  that error and return the existing ticket instead of a 500.

## Consequences

- No separate idempotency-keys table is needed in v1. Whether one is needed at all is a Phase 2 decision.
- The handler must recognise the unique-violation error from Postgres and treat it as "already won",
  not as a server error.
- Inside the Phase 2 transaction, the "already has a ticket" check must run before the counter is lowered,
  or a retry would use up a second ticket (see [0013](0013-phase-2-remaining-counter-column.md)).
