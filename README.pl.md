# Editorial Workflow Automation: system pracy redakcji

🇬🇧 [English](README.md) · 🇵🇱 Polski · 🇩🇪 [Deutsch](README.de.md)

[![CI](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/editorial-workflow-automation/actions/workflows/ci.yml)

> ▶️ **[Otwórz demo na żywo](https://techniksawery.github.io/editorial-workflow-automation/)**
>
> Na ekranie logowania kliknij konto testowe. Demo działa bez serwera: atrapa w przeglądarce odtwarza role, maszynę stanów, wersje tekstu, powiadomienia na żywo i automatyczną publikację. Zaplanowany artykuł o Docker Compose opublikuje się sam około 2 minuty po pierwszym otwarciu.

![Tablica Kanban z artykułami](docs/demo.png)

System dla małej redakcji. Prowadzi artykuł od pomysłu, przez szkic i recenzję, do zaplanowanej, automatycznej publikacji.

## Funkcje

- **Maszyna stanów:** przy każdej zmianie statusu backend sprawdza rolę i własność artykułu
- **Cztery role:** autor, recenzent, redaktor i administrator
- **Tablica Kanban, lista i kalendarz** artykułów, z wyszukiwarką i filtrami
- **Automatyczna publikacja:** worker w tle publikuje zaplanowane artykuły o czasie
- **Powiadomienia na żywo** o komentarzach i zmianach statusu (Socket.IO)
- **Wersje tekstu**, komentarze i historia statusów
- **Pulpit** z wykresami i makietą strony głównej portalu
- **Panel administratora** do zarządzania rolami

## Technologie

| Warstwa | Technologie |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Axios, czysty CSS |
| Backend | Node.js, Express, TypeScript, Socket.IO, Zod, limit prób logowania |
| Baza danych | SQLite z Prisma, z możliwością przełączenia na PostgreSQL |
| Bezpieczeństwo | JWT, hasła haszowane PBKDF2-SHA512 |

## Droga artykułu

```mermaid
stateDiagram-v2
    [*] --> IDEA : autor dodaje pomysł
    IDEA --> DRAFT : autor zaczyna pisać
    DRAFT --> REVIEW : autor wysyła do recenzji
    REVIEW --> DRAFT : recenzent prosi o poprawki
    REVIEW --> REJECTED : recenzent odrzuca
    REJECTED --> DRAFT : autor poprawia tekst
    REVIEW --> APPROVED : recenzent zatwierdza
    APPROVED --> SCHEDULED : redaktor ustawia przyszłą datę
    APPROVED --> PUBLISHED : redaktor publikuje od razu
    SCHEDULED --> PUBLISHED : worker lub redaktor ręcznie
    SCHEDULED --> DRAFT : redaktor wycofuje
    PUBLISHED --> [*]
```

- **Autor** edytuje tylko własne artykuły i tylko jako pomysł, szkic lub tekst odrzucony.
- **Recenzent** komentuje i ocenia teksty w recenzji, ale ich nie edytuje.
- **Redaktor** planuje i publikuje zatwierdzone teksty.
- **Administrator** ma pełne prawa.

Co 30 sekund [`worker.ts`](backend/src/jobs/worker.ts) szuka zaplanowanych artykułów, których termin minął. Publikuje je, dopisuje historię i powiadamia autora, a jego otwarta strona odświeża się od razu.

## Uruchomienie

```bash
npm install
cp .env.example .env
openssl rand -hex 32   # wynik wklej do .env jako JWT_SECRET
npx prisma db push --schema=backend/prisma/schema.prisma
npx prisma db seed
npm run dev
```

Bez `JWT_SECRET` serwer nie wystartuje. Frontend: `http://localhost:5173`, backend: `http://localhost:5000`. Demo bez backendu: `VITE_DEMO=true npm run dev:frontend`.

Baza to lokalny plik SQLite, więc Docker nie jest potrzebny. Dla PostgreSQL zmień dostawcę w `schema.prisma`; `docker-compose.yml` uruchamia lokalny serwer, a [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md) opisuje bazę w chmurze.

### Konta testowe

Wszystkie mają hasło `password123`. Nie używaj ich w wersji produkcyjnej.

| Rola | E-mail |
|---|---|
| Autor | `author@wmedia.pl` |
| Recenzent | `reviewer@wmedia.pl` |
| Redaktor | `editor@wmedia.pl` |
| Administrator | `admin@wmedia.pl` |

## Struktura

```text
backend/
├── prisma/        schemat bazy i dane przykładowe
└── src/           routes, controllers, services, middlewares,
                   validators, sockets, jobs (worker publikacji)
frontend/src/
├── pages/         pulpit, artykuły, edytor, kalendarz, panel administratora
├── context/       zalogowany użytkownik i Socket.IO
└── guards/        ochrona stron według logowania i roli
e2e/               testy Playwright
```

## Decyzje techniczne

- **SQLite domyślnie:** projekt rusza bez Dockera i serwera bazy.
- **PBKDF2 zamiast bcrypt:** jest wbudowane w Node.js, więc instalacja niczego nie kompiluje.
- **Własny parser Markdown** w podglądzie: bez dodatkowej zależności.
- **Pokoje Socket.IO:** powiadomienie trafia tylko do osoby, której dotyczy.

## Testy

```bash
npx playwright install chromium   # raz
npm run test:e2e
```

Playwright klika wersję demo i sprawdza drogę od szkicu do publikacji, zaplanowaną publikację z powiadomieniem, panel administratora i widok na telefonie. CI uruchamia testy przy każdej zmianie.

## Autor

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
