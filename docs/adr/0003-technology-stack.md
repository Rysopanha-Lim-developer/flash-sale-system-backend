# 0003. Technology stack: Express (TypeScript), PostgreSQL, Docker Compose, k6

- Status: Accepted
- Date: 2026-12-12
- Phase: all

## Context

v1 is backend only. The stack must be one I can learn deeply, run locally the same way it runs on a server,
and load test from a separate machine later.

## Decision

| Area | Choice | Status |
|---|---|---|
| Backend | Express 5 written in TypeScript | Decided |
| Database | PostgreSQL (18 in Docker) | Decided |
| Database access | Raw `pg`, see [0004](0004-raw-pg-before-orm.md) | Decided for Phases 1-2 |
| Containers | Docker and Docker Compose | Decided |
| Load testing | k6 | Decided |
| Frontend | Next.js 16, React 19, TypeScript, optional and later | Decided, outside the phases |
| Hosting | DigitalOcean Droplets, see [0019](0019-separate-machine-for-load-tests.md) | Provider leaning, tier at Phase 3a |
| Domain and DNS | Own domain on Cloudflare, two subdomains (frontend, backend) | Decided, used from Phase 4 |
| Cache or gatekeeper | Redis | Only if Phase 3b data points to it |
| Reverse proxy | Nginx | Only if needed |

## Consequences

- Version 1 architecture is three boxes: client (k6), Express, Postgres.
- The frontend sits outside the phases. k6 calls the API directly, so a thin UI can be added any time after Phase 2.
- Version-specific behaviour (Node 26, Express 5, TypeScript 7, Postgres 18, Next.js 16, React 19) must be
  checked against current docs before relying on it.
