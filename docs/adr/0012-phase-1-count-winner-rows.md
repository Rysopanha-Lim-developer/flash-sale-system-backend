# 0012. Phase 1: count winner rows, then insert (knowingly oversells)

- Status: Accepted (Phase 1 only; replaced in Phase 2 by [0013](0013-phase-2-remaining-counter-column.md))
- Date: 2026-12-14
- Phase: 1

## Context

The project needs a "before" result: a naive version that shows the race condition under load, so the Phase 2
fix can be proven with numbers.

## Decision

Option A, count winner rows:

1. `SELECT count(*) FROM winners WHERE event_id = $1;`
2. If the count is 1,000 or more, return 422 (sold out).
3. Otherwise insert the winner row.

The count and the insert are two separate steps, with no transaction or lock around them.

## Consequences

- Needs no extra column.
- Under simultaneous requests several can pass step 2 before any insert happens, so more than 1,000 tickets get
  sold. That is the expected result and the "before" number for the portfolio story.
- Each request counts rows, which gets slower as the table grows. This is not worth fixing here, because the
  approach is replaced in Phase 2.
