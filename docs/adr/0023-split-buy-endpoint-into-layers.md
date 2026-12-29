# 0023. The buy endpoint is split into validation, service and controller

- Status: Accepted
- Date: 2026-12-29
- Phase: before 3a (extra work, not part of Phase 2)

## Context

The whole buy endpoint was one function in `src/index.ts`: it checked the input, ran the SQL and sent the responses. In
Phase 3b the ticket logic may change to fix a bottleneck. That is easier to do and to review when the change does not
touch the HTTP code.

## Decision

We will split the endpoint into three files, in folders by layer:

| File | Job | Must not contain |
|---|---|---|
| `src/validations/ticket.validation.ts` | Check and trim the input | `req`, `res`, SQL |
| `src/services/ticket.service.ts` | Ticket rules, SQL, the transaction | `req`, `res`, status codes |
| `src/controllers/ticket.controller.ts` | Read `req`, choose the status code, send `res` | SQL |

- `src/index.ts` only connects the URL to the controller. There is no `routes/` folder while there is one route.
- The validation and the service return an object that says what happened, with a field `ok`. TypeScript then knows which
  other fields exist.
- "Sold out" is `ok: true` in the service, because it is a normal answer and not an error. The buyer still gets 422
  ([0007](0007-status-codes-and-failure-definition.md)).
- The service throws when something breaks, such as a lost database connection. The controller catches it, logs it and
  sends the 500.

Folders by feature (`src/tickets/`) were the other option. With one endpoint both work equally well.

## Consequences

- A Phase 3b change to the ticket logic can stay inside the service.
- The hand-written checks can be replaced by a library later without touching the service.
- The responses are the same as before, with one intended difference: every database failure now gives a JSON 500. Before,
  some of them gave Express's own HTML error page.
- Tested on 2026-12-29: 12 endpoint tests, a comparison of the old and new responses, and 2 k6 runs. Both runs sold
  exactly 1,000 tickets with 0% failed (p90 956 ms cold, 826 ms warm, on the laptop). This does not show that the split
  is faster: the SQL is the same, and laptop runs vary.
- The controller recognizes "sold out" by its message text. If the text changes in the service, the type check fails until
  the controller is changed too.
- An error inside the transaction is logged twice, once by the service and once by the controller.
- k6 and the type check do not notice a missing field in a response, so response bodies need their own test.
