# Editorial Workflow Automation

🇬🇧 English · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 [Deutsch](README.de.md)

[![CI](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml)

> ▶️ **[Open the live demo](https://techniksawery.github.io/editorial-workflow-automation/)**
>
> Click a test account on the login screen. The demo runs without a server: a mock in the browser reproduces roles, the state machine, text versions, live notifications and the publishing worker. The scheduled "Docker Compose" article publishes itself about 2 minutes after your first visit. The interface is in Polish.

![Article Kanban board](docs/demo.png)

A workflow system for a small editorial team. It guides an article from idea through draft and review to scheduled, automatic publication.

## Features

- **State machine:** the backend checks the role and article ownership on every status change
- **Four roles:** author, reviewer, editor and admin
- **Kanban board, list and calendar** of articles, with search and filters
- **Automatic publishing:** a background worker publishes scheduled articles on time
- **Live notifications** about comments and status changes (Socket.IO)
- **Text versions**, comments and a status history
- **Dashboard** with charts and a mock-up of the news portal's front page
- **Admin panel** for managing user roles

## Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Axios, plain CSS |
| Backend | Node.js, Express, TypeScript, Socket.IO, Zod, login rate limiting |
| Database | SQLite with Prisma; can be switched to PostgreSQL |
| Security | JWT, passwords hashed with PBKDF2-SHA512 |

## Article workflow

```mermaid
stateDiagram-v2
    [*] --> IDEA : author adds an idea
    IDEA --> DRAFT : author starts writing
    DRAFT --> REVIEW : author sends for review
    REVIEW --> DRAFT : reviewer asks for changes
    REVIEW --> REJECTED : reviewer rejects
    REJECTED --> DRAFT : author fixes the text
    REVIEW --> APPROVED : reviewer approves
    APPROVED --> SCHEDULED : editor sets a future date
    APPROVED --> PUBLISHED : editor publishes now
    SCHEDULED --> PUBLISHED : worker, or editor by hand
    SCHEDULED --> DRAFT : editor withdraws
    PUBLISHED --> [*]
```

- **Author** edits only their own articles, and only as an idea, draft or rejected text.
- **Reviewer** comments on and assesses texts in review, but does not edit them.
- **Editor** schedules and publishes approved texts.
- **Admin** has full rights.

Every 30 seconds [`worker.ts`](backend/src/jobs/worker.ts) looks for scheduled articles whose time has come. It publishes them, adds a history entry and notifies the author, whose open page refreshes at once.

## Running

```bash
npm install
cp .env.example .env
openssl rand -hex 32   # paste the result into .env as JWT_SECRET
npx prisma db push --schema=backend/prisma/schema.prisma
npx prisma db seed
npm run dev
```

The server does not start without `JWT_SECRET`. Frontend: `http://localhost:5173`, backend: `http://localhost:5000`. The demo without a backend: `VITE_DEMO=true npm run dev:frontend`.

The database is a local SQLite file, so Docker is not needed. For PostgreSQL, change the provider in `schema.prisma`; `docker-compose.yml` starts a local server, and [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md) (in Polish) describes a cloud database.

### Test accounts

They all use the password `password123`. Do not use them in production.

| Role | E-mail |
|---|---|
| Author | `author@wmedia.pl` |
| Reviewer | `reviewer@wmedia.pl` |
| Editor | `editor@wmedia.pl` |
| Admin | `admin@wmedia.pl` |

## Structure

```text
backend/
├── prisma/        database schema and sample data
└── src/           routes, controllers, services, middlewares,
                   validators, sockets, jobs (publishing worker)
frontend/src/
├── pages/         dashboard, articles, editor, calendar, admin panel
├── context/       signed-in user and Socket.IO
└── guards/        route protection by login and role
e2e/               Playwright tests
```

## Technical decisions

- **SQLite by default:** the project starts without Docker or a database server.
- **PBKDF2 instead of bcrypt:** built into Node.js, so nothing has to be compiled during installation.
- **Own Markdown parser** for the preview: no extra dependency.
- **Socket.IO rooms:** a notification goes only to the person it concerns.

## Tests

```bash
npx playwright install chromium   # once
npm run test:e2e
```

Playwright clicks through the demo and checks the path from draft to publication, scheduled publishing with a notification, the admin panel and the phone layout. CI runs the tests on every change.

## Author

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
