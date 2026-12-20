# 0006. Load benchmark and performance targets

- Status: Accepted
- Date: 2026-12-14
- Phase: 0

## Context

"10,000 users at once" is not a number a load test can run. Rough math had to turn it into a request rate,
and targets had to be set before the first test so results are judged against something fixed, not guessed
afterwards.

## Decision

- Benchmark: 2,000 requests per second for 5 seconds, evenly spread (10,000 requests, one per user).
- Use an arrival-rate executor in k6, not a fixed number of VUs. A closed model (fixed VUs) sends less load
  when the server slows down, which hides the problem a flash sale creates.
- Response time: p95 under 1000 ms and p90 under 500 ms.
- Failure rate: under 5% of requests (what counts as a failure is in [0007](0007-status-codes-and-failure-definition.md)).
- Correctness: never more than 1,000 tickets sold. No tolerance.

## Consequences

- The current `src/k6/loadtest.ts` (100 VUs for 60 s on `GET /`) is a warm-up, not this benchmark. A new
  script is needed in Phase 1.
- Speed numbers alone cannot show overselling. After each run the database must be checked: winner rows
  equal the ticket count, and no user holds more than one ticket.
- After each run, record percentiles and error rate so the phases can be compared side by side.
