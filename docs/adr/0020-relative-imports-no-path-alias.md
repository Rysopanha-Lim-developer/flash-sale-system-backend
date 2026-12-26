# 0020. Relative imports only; no `@/*` path alias

- Status: Accepted
- Date: 2026-12-26
- Phase: 1

## Context

`tsconfig.json` mapped `@/*` to `./src/*`. `tsc` and `tsx` understand that mapping, but `tsc` does not rewrite the
import in its output, so `node dist/...` fails with "Cannot find package '@/...'". This was left open in
[0016](0016-docker-multi-stage-build-and-dev-watch.md). No file in `src` used the alias.

Options: remove it, replace it with the `imports` field in `package.json` (Node subpath imports), or add a tool
that rewrites the paths after `tsc`.

## Decision

Turn the alias off and use relative imports with the `.js` extension, for example `./db.js`.

## Consequences

- The same import works in `tsc`, `tsx` and `node dist/...`, with no extra dependency or build step.
- An `@/` import now fails the type-check instead of failing only in production.
- Deep folders would make relative paths long. If that happens, look at Node subpath imports first.
