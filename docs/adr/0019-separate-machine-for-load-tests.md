# 0019. Load tests run on a separate machine; minimal deployment in Phase 3a, hardening in Phase 4

- Status: Accepted (sizes, region and how long the Droplets stay up: see [0021](0021-droplet-sizes-region-and-lifetime.md))
- Date: 2026-12-12
- Phase: 3a, 4

## Context

k6 results are only valid when k6 runs on a different machine from the app; on one laptop they share CPU and
there is almost no network delay. The original API plan put all deployment in Phase 4, which would mean no
valid numbers until the end. Vercel and similar platforms do not allow unauthorized load testing.

## Decision

- Phases 1 and 2 run locally (fixing bugs in script and code).
- Phase 3a: two DigitalOcean Droplets in the same region, one for the app (Compose) and one for k6.
  Created per session and destroyed afterwards.
- Phase 4: harden and deploy properly (non-root containers, secrets, firewall, Cloudflare, real login, bot protection).
- Load tests go only to servers I manage, within the provider's rules.

## Consequences

- Realistic numbers are available from Phase 3a, before hardening.
- Each session costs a little money and setup time; destroying the VMs keeps the cost low.
- To verify before Phase 3a: the provider's acceptable-use policy on load testing, DigitalOcean resize rules
  (disk resizes may be permanent), current pricing, and latency from Phnom Penh.
- With Cloudflare in front (Phase 4), its proxy or per-IP protections may interfere with single-IP k6 traffic;
  consider testing the origin directly.
