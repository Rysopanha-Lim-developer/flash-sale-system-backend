# 0007. Status codes per outcome and the definition of a failure

- Status: Accepted
- Date: 2026-12-14
- Phase: 0

## Context

In a flash sale 9,000 of 10,000 users are expected to not get a ticket. If "sold out" were counted as a
failure, a perfectly correct run would show a 90% failure rate. The status codes and the failure definition
had to be fixed before running k6.

## Decision

| Outcome | Status |
|---|---|
| Won a ticket | 200 |
| Sold out | 422 (used for sold out only) |
| Bad input, including an invalid event UUID in the URL | 400 |
| Event not found (a valid UUID, but no such row in `events`) | 404 (added 2026-12-20) |

- Sold out is 422 because it is a business-rule failure that stays true during the rush and days later.
- Bad input is 400, not 500: a client mistake is not a server failure.
- A missing event is 404, not 400: the request is well formed, but the resource it points to does not exist
  ([RFC 9110, 404 Not Found](https://www.rfc-editor.org/rfc/rfc9110#name-404-not-found)).
- Counted as failures: 500, 501, 503, 400, 404, timeouts, connection errors and missing responses.
- Not a failure: a correct sold-out 422. A user who cannot get a ticket is not a failure.

## Consequences

- k6 counts 4xx as failed by default (to verify against k6 docs), so the script must tell k6 that 422 is an
  expected response, or the failure-rate threshold will be meaningless.
- 400 counts as a failure in the load test even though it is the client's fault, because the k6 script should
  never send bad input. A 400 there means a bug in the script or the server.
- The same goes for 404: the script must use the seeded event's ID, so a 404 under load is a bug.
