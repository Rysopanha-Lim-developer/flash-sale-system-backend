# Phase 3b results: finding and reducing the bottleneck

- Date: 2027-01-02
- Before: `main` at `b42585b`, the Phase 2 code. Its 3 runs from [Phase 3a](phase-3a.md) count too: same code, same servers.
- Fix 1: `1f23615`. Fix 2: `12e7805`, which includes fix 1.
- Script, load and Droplets: the same as in Phase 3a

**The bottleneck is the app server's single CPU, shared by Node and Postgres. Two changes to the queries lowered p90 from
7.49 s to 5.46 s (-27%) and raised the answered requests from 367 to 519 per second (+41%). Every run still sold exactly
1,000 tickets. The 500 ms target is still missed by a factor of about 11.**

## Finding the bottleneck

| Measured on the app Droplet | Result |
|---|---|
| DigitalOcean graph | 53% CPU at most. Too slow for a load of about 13 s: it hides short peaks |
| `vmstat`, every second | The CPU was full (0% idle) for 13 s in a row |
| `top`, every second | Node used 51% and Postgres 45% while the CPU was full |
| Memory, disk, other customers on the hardware | No swapping, and almost no waiting for the disk or the host |

- Every query costs CPU twice: Postgres runs it, and Node sends it and reads the answer.
- Before fix 2, a CPU profile of Node was recorded on the laptop. Its largest item was `writev` (28%), which hands data to
  the network: about 17 points for queries to Postgres and 11 for answers to buyers.
- So both fixes remove queries.

## The two fixes

Both are in `src/services/ticket.service.ts`.

| Queries per request | Before | Fix 1 | Fix 2 |
|---|---|---|---|
| Buyer who comes too late | 6 | 2 | **1** |
| Buyer who gets a ticket | 6 | 6 | **5** |

- **Fix 1:** the first query also reads `remaining`. At 0, the buyer gets "sold out" before a transaction starts.
- **Fix 2:** one `LEFT JOIN` reads the event and the user's ticket together, instead of two queries.
- **Neither can oversell.** The early check only turns buyers away. `UPDATE ... WHERE remaining > 0` still decides who gets a
  ticket ([ADR 0013](../adr/0013-phase-2-remaining-counter-column.md)).

## Results

| Run | Tickets in the database | p90 | p95 | Median | Failed | Requests/s | Dropped |
|---|---|---|---|---|---|---|---|
| Target | **1,000** | < 500 ms | < 1000 ms | | < 5% | 2,000 | 0 |
| Before, 3a run 1 | 1,000 | 6.82 s | 6.84 s | 5.85 s | 0% | 393 | 5,346 |
| Before, 3a run 2 | 1,000 | 7.49 s | 7.61 s | 6.02 s | 0% | 367 | 5,368 |
| Before, 3a run 3 | 1,000 | 6.89 s | 7.53 s | 5.63 s | 0% | 392 | 5,318 |
| Before, run 1 | 1,000 | 8.09 s | 9.59 s | 7.01 s | 0% | 319 | 5,697 |
| Before, run 2 | 1,000 | 7.71 s | 7.80 s | 5.99 s | 0% | 365 | 5,311 |
| Fix 1, run 1 | 1,000 | 5.93 s | 6.49 s | 4.67 s | 0% | 482 | 5,553 |
| Fix 1, run 2 | 1,000 | 6.50 s | 7.14 s | 5.21 s | 0% | 437 | 5,595 |
| Fix 1, run 3 | 1,000 | 5.09 s | 5.56 s | 4.49 s | 0% | 502 | 5,477 |
| Fix 2, run 1 | 1,000 | 4.94 s | 5.35 s | 4.42 s | 0% | 528 | 5,391 |
| Fix 2, run 2 | 1,000 | 5.21 s | 6.96 s | 1.03 s | **1.91%** | 405 | 3,947 |
| Fix 2, run 3 | 1,000 | 5.46 s | 5.82 s | 4.60 s | 0% | 520 | 5,447 |
| Fix 2, run 4 | 1,000 | 5.47 s | 5.81 s | 4.49 s | 0% | 519 | 5,544 |
| Fix 2, run 5 | 1,000 | 5.77 s | 6.28 s | 4.54 s | 0% | 503 | 5,552 |

The middle value of each group:

| | Before (5 runs) | Fix 1 (3 runs) | Fix 2 (5 runs) | Total change |
|---|---|---|---|---|
| p90 | 7.49 s | 5.93 s | **5.46 s** | -27% |
| p95 | 7.61 s | 6.49 s | **5.82 s** | -24% |
| Median | 5.99 s | 4.67 s | **4.49 s** | -25% |
| Requests per second | 367 | 482 | **519** | +41% |
| Seconds with a full CPU | 12 to 13 | 8 to 9 | 7 to 9 | |

- **Fix 1 is a clear gain:** p90 -21%. Its slowest run is faster than the fastest run before it.
- **Fix 2 is a small gain and less certain:** p90 -8%. The runs overlap: the best fix 1 run beats 4 of the 5 fix 2 runs.
- p90, p95 and dropped requests missed their targets in all 13 runs. Failures and tickets met theirs in all 13.
- Raw output: [before](phase3b-test-on-droplet/before/), [fix 1](phase3b-test-on-droplet/after/) and
  [fix 2](phase3b-test-on-droplet/after-fix2/).

## The failed requests in fix 2, run 2

- 116 requests failed with `connection reset by peer`, almost all in one second, about 13 s after the load began. It is the
  same error as in Phase 1, and the cause is still **not known**.
- The app and Postgres logged no error at that time ([logs](phase3b-test-on-droplet/phase3b-fix2-logs.txt)).
- k6 counted 977 tickets, but the database had 1,000. So 23 buyers got a ticket and never received the answer.
- If they try again, they get the same ticket ([ADR 0009](../adr/0009-idempotent-retries-same-ticket.md)).
- It happened in 1 of 5 runs. That is not enough to say that fix 2 caused it, or that it did not.

## Why the target is out of reach on this server

- k6 sends 2,000 requests per second, and this one CPU answers about 520. Queries are only part of the work: Node also has to
  read every request and send every answer.
- Node alone used about 57% of the CPU for those 520 requests. So one full core for Node would reach about 900 per second.
  This is an **estimate, not a measurement**.
- A bigger server alone would not be enough. One Node process runs JavaScript on one core, so it also needs several Node
  processes, and Postgres needs its own CPU time.
- Why Phase 3b stops here: [ADR 0026](../adr/0026-close-phase-3b-with-speed-target-missed.md).

## Limits

- `top` and `vmstat` ran on the app Droplet during the tests and used a little CPU themselves.
- The groups have different sizes (5, 3 and 5 runs).
- The CPU profile comes from one run on the laptop. It shows what Node spends time on, not how fast the Droplet is.
- One setup run was deleted: k6 was given the app's public IP by mistake, and all 3,810 requests failed.

## Who did what

- **Me:** guessed that the CPU was the bottleneck, had the idea for both fixes, wrote the code, deployed it, made all the runs
  and checked the database after each one.
- **AI assistant (Claude):** gave the measuring commands, hinted that the first query could be reused in fix 1, explained
  `LEFT JOIN` and reviewed my SQL for fix 2, tested both fixes on the laptop (double clicks, last ticket), analysed the
  numbers and wrote this file.
