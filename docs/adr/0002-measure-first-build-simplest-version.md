# 0002. Build the simplest version, measure, then fix only what the measurement shows

- Status: Accepted
- Date: 2026-12-12
- Phase: all

## Context

The goal is a flash sale that sells exactly 1,000 tickets to 10,000 users arriving at once. The portfolio
story is "I found the bottleneck and fixed it", backed by before-and-after numbers, not "it handled 10k from
day one". Common flash-sale designs reach for Redis, queues, rate limiting and Nginx up front. Adding them
before any measurement would build solutions to problems that may not exist here, and would hide the
"before" numbers.

## Decision

- Build the simplest version first, measure it with k6, then fix only what the measurement shows.
- Redis, queues, rate limiting and Nginx are added only after a k6 run shows the problem each one solves.
  They are candidates for Phase 3b, not a fixed stage.
- Correctness comes before speed. "At most 1,000 tickets sold" is the rule everything is judged against,
  with no tolerance.
- The first version is meant to be wrong in specific, measurable ways (see [0012](0012-phase-1-count-winner-rows.md)).
- Phases 1 and 2 run locally in Docker Compose. Deploying earlier adds cost and moving parts before the
  overselling bug has even been seen.
- Each topic is learned just in time, when the project hits the problem it solves.

## Consequences

- Every later change needs a k6 result that justifies it. This slows down "nice to have" additions on purpose.
- The project will have real before/after numbers for each phase: naive, correct, and fixed after measurement.
- Phase 1 will knowingly ship a broken version. That is fine for a learning project, never for production.
- Known caution for later: a Redis `DECR` gatekeeper counts requests, not users. One user retrying could use
  several slots and leave tickets unsold, and if Redis says "won" but the Postgres insert fails, the counter
  must be given back. This is to be settled with data in Phase 3b, not assumed now.
