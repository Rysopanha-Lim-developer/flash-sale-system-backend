# 0024. Phase 3a and 3b Droplets stay up January 1 to 4

- Status: Accepted (start date changed to December 31: see [0025](0025-droplets-up-from-december-31.md))
- Date: 2026-12-30
- Phase: 3a, 3b

## Context

[0021](0021-droplet-sizes-region-and-lifetime.md) planned the two Droplets for January 3 to 6, 2027. Phase 2 was finished
four days early, and everything the Droplets need is ready: the payment method, permission from support for the tests,
`seed:prod`, the production port, a configurable k6 address and a Phase 1 version that can be deployed.

## Decision

I decided to create both Droplets on January 1 and destroy them on January 4, 2027. Phase 3a runs on January 1 and 2,
and Phase 3b on January 3 and 4.

This replaces only the dates in 0021. The sizes, the region and the private network stay the same.

## Consequences

- Phase 3 ends two days earlier, which leaves more time for the README and the buffer before January 10.
- The Droplets must be destroyed on January 4. A powered-off Droplet is still billed.
- If Phase 3b needs more time, each extra day costs about $1.29.
