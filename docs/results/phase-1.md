# Phase 1 results: the naive version oversells

- Date: 2026-12-28
- Endpoint code: commit `8be5743` (count winner rows, then insert, see [ADR 0012](../adr/0012-phase-1-count-winner-rows.md))
- Script: `src/k6/loadtest.ts`

**At 2,000 requests per second, the naive version sold 14 to 110 tickets too many in every run.**

## Setup

- Load: 2,000 requests per second for 5 seconds, about 10,000 requests, one per user
  ([ADR 0006](../adr/0006-load-benchmark-and-targets.md)).
- k6 v2.4.0 on Windows, with the app (Node 26.15) and Postgres 18.7 in Docker Desktop on the same laptop, in dev mode.
- `pg` pool at its default of 10 connections.
- `winners` was emptied before each run, and its rows were counted after.
- **Cold** means the first full run after the containers started. **Warm** means a later run on the same containers.

## Results

| Run | Start | Tickets sold | p90 | p95 | Median | Failed requests | Dropped |
|---|---|---|---|---|---|---|---|
| Target | | **1,000 at most** | < 500 ms | < 1000 ms | | < 5% | 0 |
| 1 | cold | **1,087** | 1.09 s | 1.46 s | 64 ms | 2.16% | 0 |
| 2 | warm | **1,057** | 843 ms | 1.33 s | 2 ms | 1.85% | 0 |
| 3 | warm | **1,021** | 709 ms | 1.05 s | 1 ms | 1.86% | 0 |
| 4 | warm | **1,014** | 580 ms | 973 ms | 1 ms | 1.55% | 0 |
| 5 | warm | **1,014** | 624 ms | 1.04 s | 1 ms | 1.85% | 0 |
| 6 | cold | **1,110** | 885 ms | 1.26 s | 89 ms | 2.16% | 0 |

- Correctness: failed in all 6 runs. No user got two tickets; too many users got one.
- p90: missed in all 6 runs. p95: met only in run 4.
- Failure rate: met in all 6 runs.

Two more warm runs were made without saving the k6 output. Both sold about 1,057 tickets.

## What the numbers show

- **The race is real.** The count and the insert are separate queries, so many requests can see a free ticket before
  the others have inserted theirs.
- **The size of the oversell depends on timing.** Both cold runs oversold more than every warm run, with the same code.
  A smaller number is not a fix: Phase 2 must give exactly 1,000 every time.
- **k6 cannot see the oversell.** Extra buyers get a normal 200, so only the row count shows it.
- **A wrong starting state hides the bug.** Several runs were started by mistake with `winners` still full. They passed
  every threshold because nothing was left to sell. They are not in the table.

## Limits

- k6 and the app shared one laptop, so the speed numbers are only a rough guide
  ([ADR 0019](../adr/0019-separate-machine-for-load-tests.md)). The oversell is valid either way.
- The failed requests seen in run 1 were connections closed before a response (`wsarecv: An existing connection was
  forcibly closed by the remote host`). The backend logged no errors and its container turned away no connections, so
  Docker Desktop's port forwarding is the likely cause. This is not confirmed. Check it again in Phase 3a.
  Phase 2 found a cause for the same error, see [phase-2.md](phase-2.md). Phase 3a shows it may not be the only one: this
  version also lost 1% to 3.5% on Linux, see [phase-3a.md](phase-3a.md).
- That warm-up causes the cold and warm difference is likely, but there are only two cold runs.

## Who did what

- **Me:** wrote the endpoint, adapted the k6 script from an example in the k6 docs, and ran the tests.
- **AI assistant (Claude):** explained the k6 options, reviewed the code, read the results with me and wrote this file.

## Repeat it for Phase 2

1. `docker compose down`, then `docker compose up --build --watch` (without `-v`, which would delete the database).
2. Three runs in a row: empty `winners`, run k6, count the rows. The first run is cold, the other two are warm.
3. Compare cold with cold and warm with warm.
