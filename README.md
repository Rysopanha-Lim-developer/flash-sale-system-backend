# Flash Sale System (backend)

> **A learning project.** I built it to learn how systems behave when thousands of people want the same thing at once. I wrote the
> code myself and used an AI assistant as a mentor ([how](#how-i-used-ai-to-learn)).

This project simulates a flash sale: 1,000 concert tickets, and a load test planned for 10,000 buyers within 5 seconds
(2,000 requests per second). **The first version sold too many: in every test, 142 to 198 people got a ticket that didn't
exist.**

It happened because several buyers could check at the same moment, all see that a ticket was left, and all buy it. This is
called a race condition.

## The result

I fixed it with a counter of the remaining tickets in the database. Checking the counter and lowering it now happen in **one
single step** (an atomic update), so two buyers can't take the same ticket. Lowering the counter and saving the buyer form one
transaction: if something goes wrong, both are undone.

| Version | Tickets sold (limit: 1,000) | 9 of 10 answers came within | Answers per second |
|---|---|---|---|
| 1. Simple version | **1,142 to 1,198** | 8.10 s | 280 |
| 2. Overselling fixed | **exactly 1,000** | 7.49 s | 367 |
| 3. Fewer database queries | **exactly 1,000** | 5.46 s | 519 |

Each version was tested 5 times on the same servers. Times and speeds are from the middle run. About 4,000 to 6,000 of the
10,000 planned requests were sent per run, because the server answered too slowly.

**Test servers:** two DigitalOcean servers in Singapore, connected over a private network.

| Server | CPU | Memory | Price |
|---|---|---|---|
| App (Node.js and PostgreSQL together) | 1 vCPU | 2 GB | $12/month |
| Load test (k6) | 2 vCPU | 4 GB | $24/month |

I kept the app server small on purpose, to find its limit sooner.

## How buying a ticket works

```mermaid
flowchart TD
    A["Buyer clicks Buy"] --> B{"Is the input valid?"}
    B -- No --> B1["400: invalid input"]
    B -- Yes --> C["One query reads the event,<br/>the tickets left and the buyer's ticket"]
    C --> D{"Does the event exist?"}
    D -- No --> D1["404: event not found"]
    D -- Yes --> E{"Does this buyer<br/>already have a ticket?"}
    E -- Yes --> E1["200: the same ticket again"]
    E -- No --> F{"Are there tickets left?"}
    F -- No --> F1["422: sold out"]
    F -- Yes --> G{"Atomic update: lower the counter<br/>by 1, only if it is above 0"}
    G -- "None left" --> F1
    G -- Done --> H["Save the buyer and commit"]
    H --> I["200: new ticket"]
```

- **Why it can't oversell:** the first check for tickets only turns buyers away early, to save work. The atomic update makes
  the real decision, and the database lets only one buyer at a time change the counter.
- **If something goes wrong,** the counter and the saved buyer are both undone.
- **A buyer who clicks twice** still gets only one ticket.

## What still limits it

- **It is too slow.** My target was an answer within 0.5 s for 9 of 10 requests, and the best version needs 5.46 s.
- **The limit is the app server's single CPU,** which Node.js and PostgreSQL share. I measured it every second during the
  tests, and it was full. Removing queries helped, but not enough.
- **In 1 of the 5 runs of version 3, 1.91% of the requests failed** because the connection was closed. I haven't found the
  cause. The database still had exactly 1,000 buyers.

All runs, raw output and limits: [Phase 1](docs/results/phase-1.md), [Phase 2](docs/results/phase-2.md),
[Phase 3a](docs/results/phase-3a.md) and [Phase 3b](docs/results/phase-3b.md). The reasons behind the decisions are in
[docs/adr](docs/adr/README.md).

## Next steps

1. **Use more than one CPU core:** run several Node.js processes behind Nginx, then repeat the same load test.
2. **Security:** input validation with Zod, login with JWT, and protection against bots.
3. **A frontend** for buyers, built with Next.js.
4. **Caching,** if a new test shows that reading from the database is the limit.
5. **Operation:** health checks, backups and monitoring.

## Built with

TypeScript, Node.js 26, Express 5, PostgreSQL 18 (hand-written SQL with `pg`), Docker Compose and k6.

## Run it

You need Git, Docker and [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/).

**1. Get the code:**

```bash
git clone https://github.com/Rysopanha-Lim-developer/flash-sale-system-backend.git
cd flash-sale-system-backend
```

**2. Create the settings and the database password.** Linux or macOS:

```bash
printf 'POSTGRES_USER=flashsale\nPOSTGRES_DB=flashsale\n' > .env
mkdir -p secrets
printf 'choose-a-password' > secrets/db_password.txt
```

Windows PowerShell:

```powershell
Set-Content .env -Encoding ascii -Value "POSTGRES_USER=flashsale", "POSTGRES_DB=flashsale"
New-Item -ItemType Directory -Force secrets
Set-Content secrets/db_password.txt -Encoding ascii -NoNewline -Value "choose-a-password"
```

**3. Start the app, create the tables and add the event:**

```bash
docker compose up --build -d
docker compose exec backend npm run migrate
docker compose exec backend npm run seed
```

**4. Run the load test, then count the tickets in the database:**

```bash
k6 run src/k6/loadtest.ts
docker compose exec postgres psql -U flashsale -d flashsale -c "SELECT remaining, (SELECT count(*) FROM winners) AS winners FROM events;"
```

The database should show `remaining` 0 and `winners` 1000. k6 may end with an error that says "thresholds have been crossed":
that means the speed targets were missed, not that the test broke.

Before you test again, empty the sale:

```bash
docker compose exec postgres psql -U flashsale -d flashsale -c "TRUNCATE winners; UPDATE events SET remaining = 1000;"
```

## How I used AI to learn

I worked with an AI assistant (Claude) the way I would work with a mentor: I tried first, then asked for hints, reviews and
explanations.

- **What I did:** designed the endpoint, the tables and the buying flow, wrote all the application code, set up the servers,
  made every test run in the tables above, and had the ideas behind both speed fixes.
- **What the AI did:** gave corrections and hints for the design, reviewed my code, ran extra tests that found several bugs
  (I fixed them), analysed the measurements, and wrote most of the text in the docs and this README.
