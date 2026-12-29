# 0022. Same-user requests: the unique constraint only, no idempotency-keys table

- Status: Accepted
- Date: 2026-12-29
- Phase: 2

## Context

[0009](0009-idempotent-retries-same-ticket.md) says a winner who asks again gets the same ticket. It left one question
for Phase 2: is the unique constraint on `(event_id, user_id)` enough, or is a separate idempotency-keys table needed?

The first "already has a ticket" check is not enough on its own. Two requests from one user can both pass it before
either has inserted a row. Then one of two things happens to the second request:

- **Tickets are left:** it lowers `remaining`, then its insert fails on the unique constraint (Postgres error `23505`).
- **It was the last ticket:** its `UPDATE` waits for the first request to commit, then returns no row. That looks like
  "sold out", although this user has just won.

## Decision

We will use the unique constraint only, and look up the user's ticket again after a rollback. No idempotency-keys table.

| Case | After `ROLLBACK`, a ticket is found | No ticket is found |
|---|---|---|
| The `UPDATE` returns no row | 200 with that ticket | 422 sold out |
| Any error in the transaction | 200 with that ticket | 500 |

- The lookup runs after the rollback, because Postgres rejects every query in a failed transaction until it ends.
- The code does not check for `23505`. If the lookup finds a ticket, returning it is correct whatever the error was.
- This refines step 2 of [0013](0013-phase-2-remaining-counter-column.md): no row from the `UPDATE` means 422 only after
  the second lookup finds no ticket.

An idempotency-keys table solves a different problem: telling a retry apart from a new, valid order by the same user.
Here one user can hold only one ticket per event, so the pair `(event_id, user_id)` already is the key.

## Consequences

- There is no extra table, no extra write per purchase and no key for the client to send.
- The rollback also gives the ticket back to `remaining`, so a double click does not use up two.
- Tested on 2026-12-29: 30 users sending 5 requests at once, 50 rounds of a double click on the last ticket, and 3,000
  users clicking twice for 1,000 tickets. Every winner got one ticket, and both answers carried the same ticket ID.
- Each sold-out request now makes one more query. About 9,000 of 10,000 requests are sold out, so this may cost speed.
  Measure it before changing it (Phase 3b).
- A double click is logged as an error, although it is expected. The log gets noisy when many users double-click.
- If one user may ever buy more than one ticket, this no longer works, and a key per order is needed.
- Not tested: Postgres dropping the connection during a purchase.
