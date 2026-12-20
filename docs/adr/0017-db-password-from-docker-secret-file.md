# 0017. The database password comes from a Docker secret file that the app reads itself

- Status: Accepted (app side to be built in Phase 1)
- Date: 2026-12-16
- Phase: setup, finished in Phase 1

## Context

The Postgres password lives only in `secrets/db_password.txt` (git- and docker-ignored) and is mounted at
`/run/secrets/db_password`. The Postgres image reads `POSTGRES_PASSWORD_FILE`, but the `pg` driver does not.
`POSTGRES_URL` in `.env` is never passed to the container.

## Decision

- Keep the password out of `.env` and out of environment variables: Compose mounts it as a Docker secret.
- The app reads the file at `POSTGRES_PASSWORD_FILE` itself and passes the value to `pg`, together with
  `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB` and `POSTGRES_USER` from the environment.
- `.env` and `secrets/` are never committed, and their values are never printed.

## Consequences

- The password does not show up in `docker inspect` or in the process environment.
- The connection code has a small extra step (read and trim the file). It should fail loudly if the file is missing.
- `POSTGRES_URL` in `.env` is unused and can be removed or wired up later.
- Lesson behind it: a config value works only if the program that runs actually reads it.
