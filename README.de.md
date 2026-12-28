# Editorial Workflow Automation: Redaktionssystem

🇬🇧 [English](README.md) · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 Deutsch

[![CI](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml)

> ▶️ **[Live-Demo öffnen](https://techniksawery.github.io/editorial-workflow-automation/)**
>
> Klicke auf der Anmeldeseite auf ein Testkonto. Die Demo läuft ohne Server: Eine Nachbildung im Browser übernimmt Rollen, Zustandsautomat, Textversionen, Live-Benachrichtigungen und die automatische Veröffentlichung. Der geplante Artikel über Docker Compose erscheint etwa 2 Minuten nach dem ersten Öffnen von selbst. Die Oberfläche ist auf Polnisch.

![Kanban-Board mit Artikeln](docs/demo.png)

Ein System für kleine Redaktionen. Es begleitet einen Artikel von der Idee über Entwurf und Prüfung bis zur geplanten, automatischen Veröffentlichung.

## Funktionen

- **Zustandsautomat:** Das Backend prüft bei jedem Statuswechsel die Rolle und wem der Artikel gehört
- **Vier Rollen:** Autor, Prüfer, Redakteur und Administrator
- **Kanban-Board, Liste und Kalender** der Artikel mit Suche und Filtern
- **Automatische Veröffentlichung:** Ein Hintergrund-Worker veröffentlicht geplante Artikel pünktlich
- **Live-Benachrichtigungen** zu Kommentaren und Statuswechseln (Socket.IO)
- **Textversionen**, Kommentare und Statusverlauf
- **Dashboard** mit Diagrammen und einem Entwurf der Portal-Startseite
- **Administration** der Benutzerrollen

## Technologien

| Schicht | Technologien |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Axios, reines CSS |
| Backend | Node.js, Express, TypeScript, Socket.IO, Zod, Limit für Anmeldeversuche |
| Datenbank | SQLite mit Prisma, auf PostgreSQL umstellbar |
| Sicherheit | JWT, Passwörter mit PBKDF2-SHA512 gehasht |

## Weg eines Artikels

```mermaid
stateDiagram-v2
    [*] --> IDEA : Autor legt Idee an
    IDEA --> DRAFT : Autor beginnt zu schreiben
    DRAFT --> REVIEW : Autor reicht zur Prüfung ein
    REVIEW --> DRAFT : Prüfer verlangt Änderungen
    REVIEW --> REJECTED : Prüfer lehnt ab
    REJECTED --> DRAFT : Autor überarbeitet den Text
    REVIEW --> APPROVED : Prüfer gibt frei
    APPROVED --> SCHEDULED : Redakteur setzt künftiges Datum
    APPROVED --> PUBLISHED : Redakteur veröffentlicht sofort
    SCHEDULED --> PUBLISHED : Worker oder Redakteur von Hand
    SCHEDULED --> DRAFT : Redakteur zieht zurück
    PUBLISHED --> [*]
```

- **Autoren** bearbeiten nur eigene Artikel und nur als Idee, Entwurf oder abgelehnten Text.
- **Prüfer** kommentieren und bewerten eingereichte Texte, bearbeiten sie aber nicht.
- **Redakteure** planen und veröffentlichen freigegebene Texte.
- **Administratoren** haben alle Rechte.

Alle 30 Sekunden sucht [`worker.ts`](backend/src/jobs/worker.ts) nach geplanten Artikeln, deren Zeitpunkt erreicht ist. Er veröffentlicht sie, ergänzt den Verlauf und benachrichtigt den Autor, dessen geöffnete Seite sich sofort aktualisiert.

## Starten

```bash
npm install
cp .env.example .env
openssl rand -hex 32   # Ergebnis als JWT_SECRET in .env eintragen
npx prisma db push --schema=backend/prisma/schema.prisma
npx prisma db seed
npm run dev
```

Ohne `JWT_SECRET` startet der Server nicht. Frontend: `http://localhost:5173`, Backend: `http://localhost:5000`. Demo ohne Backend: `VITE_DEMO=true npm run dev:frontend`.

Die Datenbank ist eine lokale SQLite-Datei, Docker wird also nicht benötigt. Für PostgreSQL den Provider in `schema.prisma` ändern; `docker-compose.yml` startet einen lokalen Server, und [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md) (auf Polnisch) beschreibt eine Cloud-Datenbank.

### Testkonten

Alle verwenden das Passwort `password123`. Nicht in der Produktion verwenden.

| Rolle | E-Mail |
|---|---|
| Autor | `author@wmedia.pl` |
| Prüfer | `reviewer@wmedia.pl` |
| Redakteur | `editor@wmedia.pl` |
| Administrator | `admin@wmedia.pl` |

## Struktur

```text
backend/
├── prisma/        Datenbankschema und Beispieldaten
└── src/           routes, controllers, services, middlewares,
                   validators, sockets, jobs (Veröffentlichungs-Worker)
frontend/src/
├── pages/         Dashboard, Artikel, Editor, Kalender, Administration
├── context/       angemeldeter Benutzer und Socket.IO
└── guards/        Seitenschutz nach Anmeldung und Rolle
e2e/               Playwright-Tests
```

## Technische Entscheidungen

- **SQLite als Standard:** Das Projekt startet ohne Docker und Datenbankserver.
- **PBKDF2 statt bcrypt:** in Node.js enthalten, bei der Installation muss nichts kompiliert werden.
- **Eigener Markdown-Parser** für die Vorschau: keine zusätzliche Abhängigkeit.
- **Socket.IO-Räume:** Eine Benachrichtigung geht nur an die betroffene Person.

## Tests

```bash
npx playwright install chromium   # einmalig
npm run test:e2e
```

Playwright klickt sich durch die Demo und prüft den Weg vom Entwurf zur Veröffentlichung, die geplante Veröffentlichung mit Benachrichtigung, die Administration und die Smartphone-Ansicht. Die CI führt die Tests bei jeder Änderung aus.

## Autor

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
