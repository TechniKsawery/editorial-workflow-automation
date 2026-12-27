// Dane startowe wersji demo. Konta i artykuły odpowiadają backend/prisma/seed.ts.
import { ArticleStatus, Role, type ActivityLog, type ArticleComment, type ArticleHistory, type ArticleVersion, type Notification, type Upload } from '../types';

export interface DemoUser {
  id: number;
  email: string;
  name: string;
  password: string;
  role: Role;
  createdAt: string;
}

export interface DemoArticle {
  id: number;
  title: string;
  lead: string;
  content: string;
  status: ArticleStatus;
  category: string;
  authorId: number;
  reviewerId: number | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaImage: string | null;
  views: number;
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoDb {
  nextId: number;
  users: DemoUser[];
  articles: DemoArticle[];
  comments: Omit<ArticleComment, 'user'>[];
  history: Omit<ArticleHistory, 'user'>[];
  versions: Omit<ArticleVersion, 'user'>[];
  uploads: Upload[];
  notifications: Notification[];
  logs: Omit<ActivityLog, 'user'>[];
}

const HOUR = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

const ADMIN = 1;
const EDITOR = 2;
const REVIEWER = 3;
const AUTHOR = 4;

type Draft = Pick<DemoArticle, 'id' | 'title' | 'lead' | 'content' | 'status' | 'category'> & Partial<DemoArticle>;

const article = (data: Draft): DemoArticle => ({
  authorId: AUTHOR, reviewerId: null, metaTitle: null, metaDescription: null, metaImage: null,
  views: 0, scheduledAt: null, publishedAt: null,
  createdAt: inHours(-24 * (20 - data.id)), updatedAt: inHours(-6 * (12 - data.id)),
  ...data,
});

export const createDemoDb = (): DemoDb => {
  const articles = [
    article({
      id: 1, status: ArticleStatus.IDEA, category: 'TECHNOLOGIE',
      title: 'Nowe trendy w projektowaniu interfejsów w 2026 roku',
      lead: 'Sztuczna inteligencja, mikrointerakcje i powrót do skeumorfizmu. Przeczytaj, jak zmieni się UX.',
      content: '# Trendy UX 2026\n\nProjektowanie interfejsów staje się bardziej zindywidualizowane.\n\n- Indywidualne schematy kolorów\n- Generatywne komponenty UI\n- Minimalizm w nowym wydaniu',
    }),
    article({
      id: 2, status: ArticleStatus.DRAFT, category: 'TECHNOLOGIE',
      title: 'Monorepo w 2026: porównanie npm, pnpm i Turborepo',
      lead: 'Zarządzanie wieloma pakietami w jednym repozytorium stało się standardem branżowym. Które narzędzie wybrać?',
      content: '# Monorepo w 2026\n\nW tym artykule przyjrzymy się **zaletom** i **wadom** poszczególnych menedżerów pakietów.',
    }),
    article({
      id: 3, status: ArticleStatus.REVIEW, category: 'TECHNOLOGIE', reviewerId: REVIEWER, views: 14,
      title: 'Node.js 24: co nowego dla programistów?',
      lead: 'Wersja 24 Node.js przynosi zmiany w natywnym wsparciu TypeScriptu oraz optymalizacje wydajności.',
      content: '# Node.js 24\n\nPrzyjrzymy się najciekawszym zmianom w Node.js 24.\n\n## TypeScript bez kompilacji\n\nNode.js usuwa adnotacje typów w trakcie ładowania pliku `.ts`, więc prosty skrypt uruchomisz bez osobnego kroku budowania.',
    }),
    article({
      id: 4, status: ArticleStatus.APPROVED, category: 'TECHNOLOGIE', reviewerId: REVIEWER, views: 31,
      title: 'Jak wdrożyć bezpieczne uwierzytelnianie JWT?',
      lead: 'Bezpieczeństwo sesji użytkownika to podstawa. Zobacz, jak poprawnie skonfigurować JWT na backendzie.',
      content: '# Bezpieczne JWT\n\nStandard JWT jest bardzo popularny, ale łatwo o błędy implementacyjne.\n\n- Używaj silnego sekretu albo pary kluczy RS256\n- Ustaw krótki czas ważności tokenu\n- Sprawdzaj rolę użytkownika po stronie serwera',
    }),
    article({
      id: 5, status: ArticleStatus.SCHEDULED, category: 'TECHNOLOGIE', reviewerId: REVIEWER, views: 22,
      scheduledAt: new Date(Date.now() + 2 * 60_000).toISOString(),
      title: 'Szybkie wprowadzenie do Docker Compose',
      lead: 'Docker Compose pozwala definiować i uruchamiać aplikacje złożone z wielu kontenerów. Oto jak zacząć.',
      content: '# Wprowadzenie do Docker Compose\n\nWystarczy jeden plik `docker-compose.yml` i polecenie `docker compose up`.',
    }),
    article({
      id: 6, status: ArticleStatus.PUBLISHED, category: 'TECHNOLOGIE', reviewerId: REVIEWER, views: 348,
      publishedAt: inHours(-24),
      title: 'Wstęp do TypeScript 5.x',
      lead: 'Podstawowe pojęcia, silne typowanie i dlaczego warto porzucić czysty JavaScript.',
      content: '# Wstęp do TypeScript\n\nTypeScript to nadzbiór JavaScriptu dodający statyczne typowanie. Wyłapuje błędy na etapie kompilacji, a nie uruchamiania.',
    }),
    article({
      id: 7, status: ArticleStatus.PUBLISHED, category: 'SPORT', reviewerId: REVIEWER, views: 512,
      publishedAt: inHours(-24 * 4),
      title: 'Jak analiza danych zmienia trening biegaczy amatorów',
      lead: 'Zegarek mierzy tętno, tempo i regenerację. Podpowiadamy, które liczby naprawdę warto śledzić.',
      content: '# Dane w treningu\n\nNajwięcej mówi trend z kilku tygodni, a nie pojedynczy wynik.\n\n- Tętno spoczynkowe\n- Tempo na progu\n- Regularność snu',
    }),
    article({
      id: 8, status: ArticleStatus.PUBLISHED, category: 'BIZNES', reviewerId: REVIEWER, views: 176,
      publishedAt: inHours(-24 * 7),
      title: 'Mała redakcja, duży kalendarz: planowanie publikacji bez chaosu',
      lead: 'Stałe terminy, jeden właściciel tekstu i jasne statusy. Tak działa przewidywalny proces redakcyjny.',
      content: '# Kalendarz redakcyjny\n\nKażdy tekst ma **jednego** autora, **jednego** recenzenta i termin. Reszta wynika ze statusu.',
    }),
  ];

  return {
    nextId: 1000,
    users: [
      { id: ADMIN, email: 'admin@wmedia.pl', name: 'Tomasz Admin', password: 'password123', role: Role.ADMIN, createdAt: inHours(-24 * 40) },
      { id: EDITOR, email: 'editor@wmedia.pl', name: 'Karol Redaktor', password: 'password123', role: Role.EDITOR, createdAt: inHours(-24 * 39) },
      { id: REVIEWER, email: 'reviewer@wmedia.pl', name: 'Marta Recenzent', password: 'password123', role: Role.REVIEWER, createdAt: inHours(-24 * 38) },
      { id: AUTHOR, email: 'author@wmedia.pl', name: 'Janusz Autor', password: 'password123', role: Role.AUTHOR, createdAt: inHours(-24 * 37) },
    ],
    articles,
    comments: [
      { id: 101, articleId: 3, userId: REVIEWER, createdAt: inHours(-30), content: 'Dobry tekst, ale popraw sekcję o natywnym uruchamianiu TS. Dodaj informację o flagach eksperymentalnych.' },
      { id: 102, articleId: 3, userId: AUTHOR, createdAt: inHours(-28), content: 'Dzięki! Zaktualizowałem treść i dopisałem, które konstrukcje wymagają osobnej flagi.' },
    ],
    history: articles.flatMap(({ id, status }) => [
      { id: 200 + id, articleId: id, userId: AUTHOR, oldStatus: null, newStatus: ArticleStatus.IDEA, changedAt: inHours(-24 * (20 - id)), comment: 'Utworzenie pomysłu artykułu.' },
      ...(status === ArticleStatus.IDEA ? [] : [
        { id: 220 + id, articleId: id, userId: AUTHOR, oldStatus: ArticleStatus.IDEA, newStatus: status, changedAt: inHours(-6 * (12 - id)), comment: 'Dane początkowe wersji demo.' },
      ]),
    ]),
    versions: [
      { id: 301, articleId: 2, userId: AUTHOR, versionNumber: 1, createdAt: inHours(-70), title: 'Monorepo w 2026', lead: 'Które narzędzie wybrać do pracy z wieloma pakietami?', content: '# Monorepo w 2026\n\nPierwsza wersja szkicu.' },
    ],
    uploads: [],
    notifications: [
      { id: 401, userId: AUTHOR, title: 'Nowy komentarz 💬', message: 'Marta Recenzent dodała komentarz do artykułu „Node.js 24: co nowego dla programistów?”.', isRead: false, createdAt: inHours(-30) },
      { id: 402, userId: AUTHOR, title: 'Artykuł zaakceptowany 💚', message: 'Twój artykuł „Jak wdrożyć bezpieczne uwierzytelnianie JWT?” został zaakceptowany.', isRead: false, createdAt: inHours(-20) },
      { id: 403, userId: REVIEWER, title: 'Nowy artykuł do recenzji 🔍', message: 'Artykuł „Node.js 24: co nowego dla programistów?” czeka na Twoją ocenę.', isRead: false, createdAt: inHours(-32) },
      { id: 404, userId: EDITOR, title: 'Artykuł gotowy do publikacji', message: '„Jak wdrożyć bezpieczne uwierzytelnianie JWT?” czeka na zaplanowanie.', isRead: false, createdAt: inHours(-19) },
    ],
    logs: [
      { id: 501, userId: ADMIN, action: 'SYSTEM_SEED', details: 'Zainicjalizowano dane wersji demo.', createdAt: inHours(-24 * 40) },
      { id: 502, userId: REVIEWER, action: 'ARTICLE_STATUS_CHANGE', details: 'Zmieniono status artykułu ID:4 z REVIEW na APPROVED.', createdAt: inHours(-20) },
    ],
  };
};
