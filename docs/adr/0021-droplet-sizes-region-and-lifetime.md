# 0021. Phase 3a Droplets: sizes, Singapore region, kept up January 3 to 6

- Status: Accepted (dates changed to January 1 to 4: see [0024](0024-droplets-up-january-1-to-4.md))
- Date: 2026-12-28
- Phase: 3a, 3b

## Context

[0019](0019-separate-machine-for-load-tests.md) put the app and k6 on two DigitalOcean Droplets in the same region. It
left the sizes and the region open, and it said the Droplets are created per session and destroyed afterwards.

Phases 3a and 3b now run on four days in a row (2027-01-03 to 2027-01-06). Rebuilding both servers every day would cost
setup time to save very little money.

## Decision

| Droplet | Size | Price (checked 2026-12-28) |
|---|---|---|
| k6 | 2 vCPU, 4 GB | $24/month, $0.0357/hour |
| App (Compose) | 1 vCPU, 2 GB | $12/month, $0.0179/hour |

- Both run in Singapore (`SGP1`), the region closest to Cambodia, in the same VPC. k6 sends its traffic over the private
  network.
- k6 gets the bigger one, because it must not become the bottleneck itself. A small app server shows its own
  bottleneck sooner.
- Both stay up from January 3 to 6, then they are destroyed. This replaces "created per session" in 0019. The rest of
  0019 still holds.

## Consequences

- The cost is about $1.29 a day, so about $5 in total before tax.
- A Droplet that is powered off is still billed. Only destroying it stops the cost.
- The servers are reachable for four days, so the firewall must allow only SSH from outside.
- These plans probably share CPU with other customers, so results can vary: run each test 3 times and use the middle
  result.
- The sizes must stay the same for every version we compare, or the numbers are not comparable.
- The region does not change the k6 numbers, because k6 and the app are in the same data center.
- Both sizes are offered in `SGP1` (checked 2026-12-28).
- To verify before January 3: DigitalOcean allows load tests between my own Droplets (asked support on 2026-12-28).
