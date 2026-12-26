# 0018. Publish the Postgres port in dev only

- Status: Accepted (localhost-only port applied 2026-12-26)
- Date: 2026-12-16
- Phase: setup before Phase 1

## Context

The backend reaches Postgres through the Compose network at `postgres:5432`. Host tools (psql, a GUI client,
checking the winner count after a k6 run) need a published port to reach it from the laptop.

## Decision

- `compose.override.yaml` (dev) publishes `5432:5432`. Prod publishes no database port.
- The safer localhost-only form `127.0.0.1:5432:5432` is written as a comment next to it, not applied yet.

## Consequences

- Host tools can connect in dev; removing or narrowing the port never breaks the backend.
- `5432:5432` binds to every interface (`0.0.0.0`), so devices on the same Wi-Fi can reach the dev database.
  Applying the localhost-only line closes that.
