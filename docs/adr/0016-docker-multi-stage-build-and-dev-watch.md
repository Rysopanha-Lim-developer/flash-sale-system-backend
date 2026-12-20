# 0016. Docker: multi-stage build for prod, Compose watch for dev

- Status: Accepted
- Date: 2026-12-16
- Phase: setup before Phase 1

## Context

Two problems blocked Phase 1:

- The prod image could not build: the prod stage ran `npm ci --omit=dev` and then `npm run build`, but
  `typescript` is a devDependency.
- The dev container copied the code at build time (`COPY . .`) with no volume or watch, so `tsx watch` watched
  an old copy and ignored my edits.

## Decision

- Multi-stage Dockerfile: `base` -> `dev` (runs `tsx watch`), `builder` (runs `npm ci` and `tsc`), `prod`
  (runs `npm ci --omit=dev`, copies only `COPY --from=builder /app-backend/dist ./dist`, runs `node dist/index.js`).
- Dev uses `develop.watch` in `compose.override.yaml`: **sync** `./src` into the container, **rebuild** when
  `package.json` changes (dependencies live in the image layers).
- Dev is started with `docker compose up --build --watch`.
- `./src/k6` is in `.dockerignore`, so the k6 script never goes into the image. `dist` is in `.gitignore` and
  `.dockerignore`.

## Consequences

- Prod image is 263 MB with no TypeScript or tsx inside (tested), and `GET /` returns 200.
- Sync runs only while a watch session is open. Containers started with `docker compose up -d` keep running old
  code with no warning.
- Compose builds only the stage a command needs, so a broken stage can stay hidden. Build each target once with
  `docker build --target <stage>` to catch it.
- The `@/*` path alias works for `tsc` and `tsx` but fails under `node dist/...`. The runtime fix is an open
  decision, due before Phase 3a.
