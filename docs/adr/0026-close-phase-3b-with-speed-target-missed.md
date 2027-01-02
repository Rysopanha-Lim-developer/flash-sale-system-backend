# 0026. Close Phase 3b with the speed target missed

- Status: Accepted
- Date: 2027-01-02
- Phase: 3b

## Context

The app server's single CPU is the bottleneck. Two fixes lowered p90 from 7.49 s to 5.46 s, but the target from
[0006](0006-load-benchmark-and-targets.md) is 500 ms. The CPU is still full, and it answers about 520 of the 2,000 requests
that arrive every second. Numbers: [phase-3b.md](../results/phase-3b.md).

## Decision

I stop optimizing here and keep the target as it is, reported as missed. The $12 server is too small for this load, and
removing one more query will not close the gap.

Redis, a queue and Nginx are not added. The data points to CPU time, and each of them would run on the same full CPU.

## Consequences

- Correctness is met: exactly 1,000 tickets in every run since Phase 2.
- Reaching the target needs several Node processes, each with its own CPU core, because one process runs JavaScript on one
  core. Postgres needs its own CPU time too, on the same server or a separate one. None of this has been tested.
- The Droplets can be destroyed as soon as the result files and logs are copied, at the latest on January 4
  ([0025](0025-droplets-up-from-december-31.md)).
- The cause of the `connection reset by peer` failures stays open.
