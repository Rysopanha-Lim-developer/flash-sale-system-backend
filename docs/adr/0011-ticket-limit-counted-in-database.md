# 0011. The 1,000-ticket limit is counted in the database, never only in memory

- Status: Accepted
- Date: 2026-12-14
- Phase: 0 (applies to all phases)

## Context

The fastest way to count sold tickets is a counter in the Node process. But the rule "never more than 1,000
sold" has no tolerance, and the app will restart and may run in more than one container.

## Decision

The database is the source of truth for the 1,000 limit. An in-memory counter is rejected as the only guard.

## Consequences

- An in-memory counter would reset on restart and each container would count its own 1,000, so it can never
  be the final authority.
- Every buy request touches the database, which is expected to become the bottleneck (hot row, Phase 3b).
- An in-memory or Redis counter in front of the database is allowed later as a shortcut to reject requests
  cheaply, but only if Phase 3b data calls for it, and the database still has the final say.
- How the database counts changes by phase: [0012](0012-phase-1-count-winner-rows.md) (Phase 1) and
  [0013](0013-phase-2-remaining-counter-column.md) (Phase 2).
