# Phase 2 results: exactly 1,000 tickets, slowed down by a Docker port setting

- Date: 2026-12-29
- Endpoint code: the commit that adds this file, on top of migration 003 (`4136a54`). It lowers `remaining` with a
  guarded `UPDATE` and inserts the winner in one transaction, see [ADR 0013](../adr/0013-phase-2-remaining-counter-column.md).
- Script: `src/k6/loadtest.ts`, unchanged since Phase 1

**At 2,000 requests per second, all 7 runs sold exactly 1,000 tickets. In the first 5 runs, 34% to 39% of requests failed.
The cause was how Docker published the port, not the app. With that one line fixed, no request failed in the 2 final runs,
but p90 is still above its target.**

## Setup

- Same load, laptop, tools and dev mode as [Phase 1](phase-1.md): 2,000 requests per second for 5 seconds, k6 v2.4.0
  on Windows, the app and Postgres in Docker Desktop, `pg` pool at its default of 10 connections.
- Before each run, `winners` was emptied and `remaining` was set back to 1,000. The rows were counted after.
- **Cold** means the first full run after the containers started. **Warm** means a later run on the same containers.

## Results with the old port setting

Port 3000 was published on all addresses.

| Run | Start | Tickets sold | p90 | p95 | Median | Failed requests | Dropped |
|---|---|---|---|---|---|---|---|
| Target | | **1,000 at most** | < 500 ms | < 1000 ms | | < 5% | 0 |
| 1 | cold | **1,000** | 2.90 s | 2.95 s | 309 ms | 38.66% | 39 |
| 2 | warm | **1,000** | 2.36 s | 2.80 s | 645 ms | 34.22% | 40 |
| 3 | warm | **1,000** | 2.42 s | 2.85 s | 655 ms | 35.24% | 33 |
| 4 | cold | **1,000** | 2.68 s | 2.92 s | 436 ms | 36.84% | 0 |
| 5 | warm | **1,000** | 2.34 s | 2.84 s | 733 ms | 35.17% | 37 |

- Correctness: passed in all 5 runs. After runs 3 and 5, `remaining` was also checked: 0, with 1,000 different users.
- p90, p95 and failure rate: missed in all 5 runs. Dropped requests: target met only in run 4.

## Final results with the port fixed

One line changed in `compose.override.yaml`: `3000:3000` became `127.0.0.1:3000:3000`. Same code, script and laptop.

| Run | Start | Tickets sold | p90 | p95 | Median | Failed requests | Dropped |
|---|---|---|---|---|---|---|---|
| Target | | **1,000 at most** | < 500 ms | < 1000 ms | | < 5% | 0 |
| 6 | cold | **1,000** | 1.15 s | 1.21 s | 414 ms | 0% | 303 |
| 7 | warm | **1,000** | 907 ms | 961 ms | 380 ms | 0% | 0 |

- **Failures: gone.** From 34% to 39% down to 0% in both runs.
- **Speed: better, but p90 still misses its target in both runs.** p95 passes only in the warm run, by 39 ms.
- **Answers per second:** 1,939 cold and 1,999 warm, up from about 1,200.
- **The 303 dropped requests were never sent.** k6 had no free virtual user for them. It prepares 2,000 and had to create
  232 more during the run, most likely because the answers were slow.

## Compared with Phase 1

Both columns use the old port setting. Phase 1 was not repeated with the new one, so runs 6 and 7 are not in this table.

| | Phase 1 (6 runs) | Phase 2 (5 runs) |
|---|---|---|
| Tickets sold | 1,014 to 1,110 | **1,000 every time** |
| p95, cold | 1.26 to 1.46 s | 2.92 to 2.95 s |
| p95, warm | 0.97 to 1.33 s | 2.80 to 2.85 s |
| Failed requests | 1.55% to 2.16% | 34.22% to 38.66% |

## What runs 1 to 5 show

- **The oversell is fixed.** Phase 1 went over the limit by a different amount each run. Phase 2 never did, cold or warm.
- **These runs were much slower than Phase 1**, on the same laptop with the same script. The follow-up test below shows
  that the port setting explains most of it, so this is not a fair measure of what the fix costs.
- **Successful answers stop at about 1,200 per second** (1,193 to 1,235) in every run, below the 2,000 per second sent.
  Phase 1 answered almost all of them.
- **The failures did not reach the logs.** Neither the backend nor Postgres logged an error, and no container restarted.
- **The median looks better than it is.** It includes failed requests, some of which ended after 0 ms. For successful
  requests alone it was 609 ms to 1.11 s.

## Why requests failed

k6 reported one error: `wsarecv: An existing connection was forcibly closed by the remote host`. To find out who closed
the connections, the same load ran against copies of the backend with a temporary database, changing one setting at a time.

| How k6 reached the backend | Runs | Failed requests | p95 |
|---|---|---|---|
| Port published on all addresses (`3000:3000`, the old setting) | 4 | **22% to 67%** | 2.19 to 4.49 s |
| Port published on `127.0.0.1` only | 4 | **0%** | 738 ms to 1.10 s |
| From inside the container's network, no published port | 3 | **0%** | 601 ms to 1.00 s |

- **The app is not the cause.** The same code answered every request that reached it, and sold exactly 1,000 tickets.
- **`tsx watch` is not the cause.** With the port on `127.0.0.1`, runs with and without it had no failures.
- Phase 1 used the same port setting, so its 2% of failures may have the same cause. This was not tested, and Phase 1 also
  lost 1% to 3.5% on Linux servers without `wslrelay`, see [phase-3a.md](phase-3a.md).

### The cause: `wslrelay.exe`

With the old setting, two Windows programs listened on port 3000. Windows gives a connection to the most exact match, so
k6's requests to `localhost` went through `wslrelay.exe`, a WSL program, and not through Docker's own program.

| Setting | Listens on any address | Listens on localhost only | Who answers `localhost` |
|---|---|---|---|
| `3000:3000` | `com.docker.backend.exe` | `wslrelay.exe` | **`wslrelay.exe`** |
| `127.0.0.1:3000:3000` | nobody | `com.docker.backend.exe` | **`com.docker.backend.exe`** |

To test it without the app, the same load ran against a tiny server that always answers after 500 ms:

| Path | Runs | Failed requests | p95 |
|---|---|---|---|
| Port on all addresses, called on `localhost`, `127.0.0.1` or `::1` (through `wslrelay`) | 8 | **3.1% to 6.8%** | 916 ms to 1.53 s |
| Same container, called on the laptop's own network address (skips `wslrelay`) | 2 | **0%** | 501 ms |
| Port on `127.0.0.1` only | 4 | **0%** | 501 ms |

- **`wslrelay` drops connections and adds 0.4 to 1 second at p95.** Docker's program adds about 1 ms. The error was the
  same `wsarecv` one.
- Not known: why `wslrelay` copes badly with this load, and why the app lost 34% to 39% when the tiny server lost 3% to 7%.
- This is about Docker Desktop on Windows. The Linux servers of Phase 3a have no `wslrelay`.

## Limits

- There is only one cold and one warm run with the fixed port. That is enough to show the failures are gone, but not to
  judge small speed differences.
- k6 and the app shared one laptop, so the speed numbers are only a rough guide
  ([ADR 0019](../adr/0019-separate-machine-for-load-tests.md)). The ticket count is valid either way.
- k6 counts 200 and 422 together, so it cannot show how many winners never received their answer.

## Who did what

- **Me:** designed the transaction flow with the AI assistant's corrections, wrote the endpoint, made the 7 numbered runs,
  reported the error, changed the port line, and confirmed which program was listening with each setting.
- **AI assistant (Claude):** reviewed and tested the endpoint, and found a missing `return` that I then fixed. It also ran
  the follow-up tests that isolated the port setting and `wslrelay.exe`, and wrote this file.

## Repeat it

1. Keep the backend port on `127.0.0.1:3000:3000`, or the failures come back.
   Then `docker compose down` and `docker compose up --build --watch` (without `-v`, which would delete the database).
2. Before each run: `TRUNCATE winners; UPDATE events SET remaining = 1000;`
3. Run k6, then check `remaining` and count the rows. Compare cold with cold and warm with warm.
