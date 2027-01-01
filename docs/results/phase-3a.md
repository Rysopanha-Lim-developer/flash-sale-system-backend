# Phase 3a results: both versions on real servers

- Dates: 2026-12-31 (Phase 1, runs 1 to 4) and 2027-01-01 (Phase 1, run 5, and all Phase 2 runs)
- Phase 1 code: branch `phase-1-deploy` (`5aaa65b`), the naive version from tag `phase-1` made ready for the server
- Phase 2 code: `main` (`b42585b`), the `remaining` counter in a transaction, split into layers
- Script: `src/k6/loadtest.ts`, the same for all 8 runs

**Phase 1 sold 142 to 198 tickets too many in all 5 runs. Phase 2 sold exactly 1,000 in all 3 runs, with no failed
request. Both versions are far too slow: the best p90 was 6.82 s, and the target is 500 ms.**

## Setup

- Two DigitalOcean Droplets in Singapore ([ADR 0021](../adr/0021-droplet-sizes-region-and-lifetime.md)): the app and
  Postgres on 1 vCPU and 2 GB, k6 on 2 vCPU and 4 GB. k6 used the private network.
- The app ran in production mode, with the `pg` pool at its default of 10 connections.
- Load: 2,000 requests per second for 5 seconds, about 10,000 requests, one per user
  ([ADR 0006](../adr/0006-load-benchmark-and-targets.md)).
- Before each run, `winners` was emptied, and in Phase 2 `remaining` was set back to 1,000. The database was checked after.
- One setup run was left out: k6 was given the app's public IP by mistake, and the app only listens on its private IP.

## Results

| Run | Tickets sold | p90 | p95 | Median | Failed requests | Completed | Dropped |
|---|---|---|---|---|---|---|---|
| Target | **1,000 at most** | < 500 ms | < 1000 ms | | < 5% | 10,000 | 0 |
| Phase 1, run 1 | **1,198** | 13.91 s | 14.32 s | 6.71 s | 3.45% | 3,994 | 6,003 |
| Phase 1, run 2 | **1,164** | 14.02 s | 14.60 s | 3.82 s | 2.24% | 4,776 | 5,223 |
| Phase 1, run 3 | **1,180** | 8.10 s | 13.94 s | 3.88 s | 2.18% | 4,765 | 5,236 |
| Phase 1, run 4 | **1,150** | 7.81 s | 13.62 s | 4.29 s | 2.04% | 3,963 | 6,038 |
| Phase 1, run 5 | **1,142** | 7.53 s | 13.55 s | 2.84 s | 0.99% | 4,840 | 5,161 |
| Phase 2, run 1 | **1,000** | 6.82 s | 6.84 s | 5.85 s | 0% | 4,650 | 5,346 |
| Phase 2, run 2 | **1,000** | 7.49 s | 7.61 s | 6.02 s | 0% | 4,633 | 5,368 |
| Phase 2, run 3 | **1,000** | 6.89 s | 7.53 s | 5.63 s | 0% | 4,685 | 5,318 |

- Correctness: failed in all 5 Phase 1 runs, passed in all 3 Phase 2 runs. k6 and the database agreed in all 8, and
  `remaining` was 0 after each Phase 2 run.
- p90, p95 and dropped requests: missed in all 8 runs. Failure rate: met in all 8 runs.
- Raw output: [Phase 1](phase1-test-on-droplet/) and [Phase 2](phase2-test-on-droplet/).

## What the numbers show

- **The oversell fix also works on real servers.** Same load, same script, exactly 1,000 tickets every time.
- **"Phase 2 is faster" is only half true.** Its p95 is about half of Phase 1's, but its median is higher than in 4 of
  the 5 Phase 1 runs. The slowest buyers wait less, and the typical buyer waits longer.
- **Failed requests make Phase 1's p95 look worse.** For successful requests alone, p95 was 7.98 s in run 4, close to
  Phase 2. In the other 4 runs it was still 13.54 to 14.61 s.
- **Phase 2 finished more requests per second:** 367 to 393, against 204 to 314 in Phase 1 (`http_reqs` in the k6 output,
  failed requests included).
- **More than half of the planned requests were never sent.** Dropped requests were not refused by the server: k6 had no
  free virtual user for them, because the others were still waiting for slow answers. So these runs do not show that the
  app can handle 10,000 buyers.

## Why Phase 2 was not slower

Phase 2 buyers wait for each other at the `UPDATE`, so a slower result was expected. The code shows a likely reason why
that did not happen. It was **not measured** step by step.

| For one successful purchase | Phase 1 | Phase 2 |
|---|---|---|
| How it uses the pool | `pool.query()` for every query | `pool.connect()` once, then `client.query()` |
| Times it waits for a connection | 4 (event, winner, count, insert) | 1 |

- **Phase 1 goes to the back of the line after every query.** Phase 2 keeps its connection until the purchase is done.
- **The wait at the `UPDATE` is short.** It lasts until the `COMMIT`, and at most 10 requests can be there, one per
  connection. Once `remaining` is 0, the `UPDATE` finds no row to change, so later requests have almost nothing to wait for.
- **Phase 2 has no `COUNT(*)`.** Phase 1 counts all sold tickets again for every new buyer.

This does not explain why Phase 1 often had the lower median.

## Why requests failed in Phase 1

The cause is **not known**. What the data shows:

- All 478 failures were `connection reset by peer`: the connection was closed from the app server's side, without an answer.
  They were not "sold out" answers or 500 errors.
- In each run, all failures came within 1 to 3 seconds of each other.
- The Droplets run Linux, so this is not `wslrelay.exe`, the Windows program behind the failures in [Phase 2](phase-2.md).
- The atomic `UPDATE` cannot be named as the fix. Phase 2 also changed how requests use connections and handle errors.

## Compared with the laptop

| | Laptop | Droplets |
|---|---|---|
| Phase 1 p90 | 580 ms to 1.09 s (6 runs) | 7.53 to 14.02 s (5 runs) |
| Phase 1 median | 1 to 89 ms | 2.84 to 6.71 s |
| Phase 2 p90 | 907 ms to 1.15 s (2 runs, port fixed) | 6.82 to 7.49 s (3 runs) |
| Phase 2 median | 380 to 414 ms | 5.63 to 6.02 s |

- Both versions are many times slower on the Droplets. **Why is the question for Phase 3b.**
- Known differences: the app Droplet has only 1 vCPU and 2 GB, and k6 runs on its own machine. The small app server was
  chosen on purpose, to show the bottleneck sooner (ADR 0021).
- So the laptop and Droplet numbers must not be compared as "before and after". Compare Droplet runs with Droplet runs.

## Limits

- **The CPU and memory of the app Droplet were not recorded**, so these runs cannot show what it was busy with.
- The Phase 1 container logs were not saved before the containers were removed, so they cannot help to explain the resets.
- k6 had enough CPU in Phase 1 run 5 and in all Phase 2 runs: at least 24% idle after the first second, with at most 1%
  lost to other customers on the same hardware ("steal"). In Phase 1 run 4, steal reached 40%. Runs 1 to 3 were not recorded.
- Phase 1 ran on two days and Phase 2 on one. Run 5 was made to check that the servers were about as fast on the second
  day, and it was close to run 4.

## Who did what

- **Me:** created and set up both Droplets and their firewalls, made all 8 runs, checked the database after each one, copied
  the files, compared the two versions and asked why Phase 2 was not slower.
- **AI assistant (Claude):** gave and explained the commands, checked the files, explained the difference in how the two
  versions use the pool, and wrote this file.

## Repeat it

1. App Droplet: `git switch` to the version, `docker compose up -d --build`, then `migrate:prod` and `seed:prod` if the
   database is empty. Use one version at a time, each with its own empty database.
2. Before each run: `TRUNCATE winners;` and, in Phase 2, `UPDATE events SET remaining = 1000;`
3. k6 Droplet, on `main`: `k6 run -e APP_PRIVATE_IP=<app private IP> src/k6/loadtest.ts`. Record the CPU on both Droplets.
4. Check `remaining` and count the rows **before** the next reset. Save the container logs before `docker compose down`.
