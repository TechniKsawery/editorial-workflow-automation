// Atrapa backendu dla wersji demo (GitHub Pages nie uruchamia Node.js).
// Podmienia adapter Axiosa oraz Socket.IO i odtwarza logikę z backend/src/services
// (maszyna stanów, uprawnienia ról, wersje tekstu, worker publikacji) na danych w localStorage.
import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import api from '../services/api';
import { setSocketFactory, type AppSocket } from '../services/socket';
import { ArticleStatus, Role } from '../types';
import { showDemoBanner } from './banner';
import { createDemoDb, type DemoArticle, type DemoDb, type DemoUser } from './data';

const STORAGE_KEY = 'wmedia-demo-db';
const SESSION_KEY = 'wmedia_token';
const TOKEN_PREFIX = 'demo-user-';
const WORKER_INTERVAL = 5000;

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const load = (): DemoDb => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as DemoDb;
  } catch {
    // Uszkodzony zapis: zaczynamy od danych początkowych
  }
  return createDemoDb();
};

let db = load();

const save = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Brak miejsca (np. duży załącznik): zmiany działają do odświeżenia strony
  }
};

const now = () => new Date().toISOString();
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

// ------------------------------------------------------------------------------
// Zdarzenia realtime
// ------------------------------------------------------------------------------
type Listener = (payload: unknown) => void;
const listeners = new Map<string, Set<Listener>>();
// Po odpowiedzi HTTP, tak jak w prawdziwej aplikacji zdarzenie dociera osobnym kanałem
const emit = (event: string, payload: unknown) =>
  setTimeout(() => listeners.get(event)?.forEach((listener) => listener(payload)), 50);

const createDemoSocket = (): AppSocket => {
  const own: [string, Listener][] = [];
  const socket = {
    on(event: string, listener: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      own.push([event, listener]);
      return socket;
    },
    disconnect() {
      own.forEach(([event, listener]) => listeners.get(event)?.delete(listener));
      return socket;
    },
  };
  return socket as unknown as AppSocket;
};

const currentUser = (): DemoUser | undefined => {
  const id = localStorage.getItem(SESSION_KEY)?.replace(TOKEN_PREFIX, '');
  return db.users.find((user) => String(user.id) === id);
};

const notify = (userId: number, title: string, message: string) => {
  const notification = { id: db.nextId++, userId, title, message, isRead: false, createdAt: now() };
  db.notifications.push(notification);
  if (currentUser()?.id === userId) emit('notification', notification);
};

const log = (userId: number | null, action: string, details: string) =>
  db.logs.push({ id: db.nextId++, userId, action, details, createdAt: now() });

const addHistory = (articleId: number, userId: number, oldStatus: ArticleStatus | null, newStatus: ArticleStatus, comment: string) =>
  db.history.push({ id: db.nextId++, articleId, userId, oldStatus, newStatus, changedAt: now(), comment });

// ------------------------------------------------------------------------------
// Widoki danych (odpowiednik `include` z Prismy)
// ------------------------------------------------------------------------------
const person = (id: number | null) => {
  const user = db.users.find((u) => u.id === id);
  return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
};
const withUser = <T extends { userId: number | null }>(item: T) => ({ ...item, user: person(item.userId) });
const forArticle = <T extends { articleId: number }>(items: T[], id: number) => items.filter((item) => item.articleId === id);
const sessionUser = ({ id, email, name, role, createdAt }: DemoUser) => ({ id, email, name, role, createdAt });

const listItem = (article: DemoArticle) => ({
  ...article,
  author: person(article.authorId),
  reviewer: person(article.reviewerId),
  uploads: forArticle(db.uploads, article.id),
  _count: { comments: forArticle(db.comments, article.id).length },
});

const findArticle = (id: number) => {
  const article = db.articles.find((a) => a.id === id);
  if (!article) throw new HttpError(404, 'Artykuł o podanym ID nie został znaleziony.');
  return article;
};

const validateArticle = (data: Record<string, unknown>) => {
  if ('title' in data && (text(data.title).length < 3 || text(data.title).length > 150)) throw new HttpError(400, 'Tytuł musi mieć od 3 do 150 znaków.');
  if ('lead' in data && (text(data.lead).length < 5 || text(data.lead).length > 500)) throw new HttpError(400, 'Lead musi mieć od 5 do 500 znaków.');
  if ('content' in data && text(data.content).length < 10) throw new HttpError(400, 'Treść artykułu musi mieć co najmniej 10 znaków.');
};

const assertCanEdit = (user: DemoUser, article: DemoArticle) => {
  if (user.role === Role.REVIEWER) throw new HttpError(400, 'Brak uprawnień. Recenzenci nie mogą edytować treści artykułu.');
  if (user.role !== Role.AUTHOR) return;
  if (article.authorId !== user.id) throw new HttpError(400, 'Brak uprawnień. Nie możesz edytować cudzych artykułów.');
  if (![ArticleStatus.IDEA, ArticleStatus.DRAFT, ArticleStatus.REJECTED].includes(article.status)) {
    throw new HttpError(400, `Brak uprawnień. Autor nie może edytować artykułu w statusie ${article.status}.`);
  }
};

const saveVersion = (article: DemoArticle, userId: number) => {
  const versionNumber = Math.max(0, ...forArticle(db.versions, article.id).map((v) => v.versionNumber)) + 1;
  const { id: articleId, title, lead, content } = article;
  db.versions.push({ id: db.nextId++, articleId, userId, title, lead, content, versionNumber, createdAt: now() });
};

// ------------------------------------------------------------------------------
// Maszyna stanów: te same przejścia co w backend/src/services/article.service.ts
// ------------------------------------------------------------------------------
const { IDEA, DRAFT, REVIEW, APPROVED, SCHEDULED, PUBLISHED, REJECTED } = ArticleStatus;
const TRANSITIONS: Partial<Record<Role, Partial<Record<ArticleStatus, ArticleStatus[]>>>> = {
  [Role.AUTHOR]: { [IDEA]: [DRAFT], [DRAFT]: [REVIEW], [REJECTED]: [DRAFT] },
  [Role.REVIEWER]: { [REVIEW]: [APPROVED, REJECTED, DRAFT] },
  [Role.EDITOR]: { [APPROVED]: [SCHEDULED, PUBLISHED], [SCHEDULED]: [PUBLISHED, DRAFT, REVIEW] },
};

function changeStatus(user: DemoUser, article: DemoArticle, next: ArticleStatus, comment: string, scheduledAt: string | null) {
  const previous = article.status;
  if (previous === next) return;

  if (user.role === Role.AUTHOR && article.authorId !== user.id) {
    throw new HttpError(400, 'Brak uprawnień. Autor może zarządzać tylko własnymi artykułami.');
  }
  if (user.role === Role.REVIEWER && article.reviewerId && article.reviewerId !== user.id) {
    throw new HttpError(400, 'Brak uprawnień. Ten artykuł jest przypisany do innego recenzenta.');
  }
  if (user.role !== Role.ADMIN && !TRANSITIONS[user.role]?.[previous]?.includes(next)) {
    throw new HttpError(400, `Brak uprawnień. Twoja rola nie pozwala zmienić statusu z ${previous} na ${next}.`);
  }
  if (next === SCHEDULED && (!scheduledAt || new Date(scheduledAt) <= new Date())) {
    throw new HttpError(400, 'Planowana data publikacji musi być w przyszłości.');
  }

  article.status = next;
  article.scheduledAt = next === SCHEDULED ? scheduledAt : null;
  if (next === PUBLISHED) article.publishedAt = now();
  article.updatedAt = now();
  addHistory(article.id, user.id, previous, next, comment || `Zmieniono status z ${previous} na ${next}.`);
  log(user.id, 'ARTICLE_STATUS_CHANGE', `Zmieniono status artykułu ID:${article.id} z ${previous} na ${next}.`);

  if (article.authorId !== user.id) {
    notify(article.authorId, 'Zmiana statusu artykułu', `Artykuł „${article.title}”: ${previous} → ${next}. ${comment}`.trim());
  }
  if (next === REVIEW) {
    const recipients = article.reviewerId ? [article.reviewerId] : db.users.filter((u) => u.role === Role.REVIEWER).map((u) => u.id);
    recipients.forEach((id) => notify(id, 'Nowy artykuł do recenzji 🔍', `Artykuł „${article.title}” czeka na Twoją ocenę.`));
  }
  emit('article_updated', { articleId: article.id, status: next });
}

/** Odpowiednik backend/src/jobs/worker.ts: publikuje artykuły, których termin minął. */
function publishDue() {
  const due = db.articles.filter((a) => a.status === SCHEDULED && a.scheduledAt && new Date(a.scheduledAt) <= new Date());
  if (due.length === 0) return;
  for (const article of due) {
    Object.assign(article, { status: PUBLISHED, publishedAt: now(), scheduledAt: null, updatedAt: now() });
    addHistory(article.id, article.authorId, SCHEDULED, PUBLISHED, 'Automatyczna publikacja przez systemowy harmonogram zadań.');
    log(null, 'SYSTEM_ARTICLE_PUBLISH', `Automatycznie opublikowano artykuł ID:${article.id} o tytule "${article.title}"`);
    notify(article.authorId, 'Artykuł został opublikowany! 🎉', `Twój zaplanowany artykuł „${article.title}” został automatycznie opublikowany.`);
    emit('article_updated', { articleId: article.id, status: PUBLISHED });
  }
  save();
}

const stats = () => {
  const countBy = <K extends string>(values: K[]) =>
    [...new Set(values)].map((value) => [value, { _all: values.filter((v) => v === value).length }] as const);
  const newestLogs = [...db.logs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
  return {
    counters: {
      users: db.users.length, articles: db.articles.length, comments: db.comments.length, uploads: db.uploads.length,
      views: db.articles.reduce((sum, a) => sum + a.views, 0),
    },
    usersByRole: countBy(db.users.map((u) => u.role)).map(([role, _count]) => ({ role, _count })),
    articlesByStatus: countBy(db.articles.map((a) => a.status)).map(([status, _count]) => ({ status, _count })),
    topAuthors: db.users
      .filter((u) => u.role === Role.AUTHOR)
      .map(({ id, name, email }) => ({ id, name, email, _count: { authoredArticles: db.articles.filter((a) => a.authorId === id).length } }))
      .sort((a, b) => b._count.authoredArticles - a._count.authoredArticles)
      .slice(0, 5),
    recentLogs: newestLogs.map(withUser),
  };
};

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new HttpError(400, 'Nie udało się odczytać pliku.'));
    reader.readAsDataURL(file);
  });

// ------------------------------------------------------------------------------
// Trasy
// ------------------------------------------------------------------------------
interface Request {
  user: DemoUser;
  json: Record<string, unknown>;
  form: FormData | null;
  id: number;
  subId: number;
}

const startSession = (user: DemoUser) => ({ token: `${TOKEN_PREFIX}${user.id}`, user: sessionUser(user) });

const requireRole = (user: DemoUser, ...roles: Role[]) => {
  if (!roles.includes(user.role)) throw new HttpError(403, 'Brak uprawnień do wykonania tej operacji.');
};

const publicRoutes: Record<string, (json: Record<string, unknown>) => unknown> = {
  'POST /auth/login': ({ email, password }) => {
    // Konta założone w demo nie mają zapisanego hasła, więc przyjmują dowolne.
    const user = db.users.find((u) => u.email === text(email) && (!u.password || u.password === password));
    if (!user) throw new HttpError(400, 'Niepoprawny e-mail lub hasło.');
    return startSession(user);
  },
  'POST /auth/register': (json) => {
    const [email, name] = [text(json.email), text(json.name)];
    if (String(json.password ?? '').length < 6) throw new HttpError(400, 'Hasło musi mieć co najmniej 6 znaków.');
    if (name.length < 2) throw new HttpError(400, 'Imię lub nazwa użytkownika musi mieć co najmniej 2 znaki.');
    if (db.users.some((u) => u.email === email)) throw new HttpError(400, 'Użytkownik o podanym adresie e-mail już istnieje.');
    // Hasła nie zapisujemy: demo trzyma dane jawnie w localStorage.
    const user: DemoUser = { id: db.nextId++, email, name, password: '', role: Role.AUTHOR, createdAt: now() };
    db.users.push(user);
    return startSession(user);
  },
};

const routes: [method: string, path: RegExp, handler: (req: Request) => unknown][] = [
  ['GET', /^\/auth\/me$/, ({ user }) => ({ user: sessionUser(user) })],
  ['GET', /^\/auth\/notifications$/, ({ user }) => ({
    notifications: db.notifications.filter((n) => n.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  })],
  ['PATCH', /^\/auth\/notifications\/read-all$/, ({ user }) => {
    db.notifications.filter((n) => n.userId === user.id).forEach((n) => { n.isRead = true; });
    return {};
  }],
  ['PATCH', /^\/auth\/notifications\/(\d+)\/read$/, ({ user, id }) => {
    const notification = db.notifications.find((n) => n.id === id && n.userId === user.id);
    if (!notification) throw new HttpError(404, 'Powiadomienie nie istnieje lub nie należy do Ciebie.');
    notification.isRead = true;
    return { notification };
  }],

  ['GET', /^\/admin\/stats$/, () => ({ stats: stats() })],
  ['GET', /^\/admin\/users$/, ({ user }) => {
    requireRole(user, Role.ADMIN, Role.EDITOR);
    return {
      users: [...db.users].reverse().map((u) => ({
        ...sessionUser(u),
        _count: {
          authoredArticles: db.articles.filter((a) => a.authorId === u.id).length,
          reviewedArticles: db.articles.filter((a) => a.reviewerId === u.id).length,
        },
      })),
    };
  }],
  ['PUT', /^\/admin\/users\/(\d+)\/role$/, ({ user, id, json }) => {
    requireRole(user, Role.ADMIN);
    if (user.id === id) throw new HttpError(400, 'Nie możesz zmienić własnej roli w tym panelu.');
    const target = db.users.find((u) => u.id === id);
    if (!target) throw new HttpError(404, 'Użytkownik nie istnieje w systemie.');
    target.role = json.role as Role;
    log(user.id, 'USER_ROLE_CHANGE', `Zmieniono rolę użytkownika ${target.email} (ID:${id}) na ${target.role}`);
    return { user: sessionUser(target) };
  }],

  ['GET', /^\/articles$/, () => ({
    articles: [...db.articles].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(listItem),
  })],
  ['GET', /^\/articles\/calendar$/, () => ({
    articles: db.articles.filter((a) => a.status === SCHEDULED || a.status === PUBLISHED).map(listItem),
  })],
  ['POST', /^\/articles$/, ({ user, json }) => {
    requireRole(user, Role.AUTHOR, Role.ADMIN);
    const { title = '', lead = '', content = '', category } = json;
    validateArticle({ title, lead, content });
    const article: DemoArticle = {
      id: db.nextId++, title: text(title), lead: text(lead), content: text(content), category: text(category) || 'SPORT',
      status: IDEA, authorId: user.id, reviewerId: null, metaTitle: null, metaDescription: null, metaImage: null,
      views: 0, scheduledAt: null, publishedAt: null, createdAt: now(), updatedAt: now(),
    };
    db.articles.push(article);
    addHistory(article.id, user.id, null, IDEA, 'Utworzenie pomysłu artykułu.');
    log(user.id, 'ARTICLE_CREATE', `Utworzono artykuł (pomysł) ID:${article.id} o tytule "${article.title}"`);
    emit('article_updated', { articleId: article.id, status: IDEA });
    return { article: listItem(article) };
  }],
  ['POST', /^\/articles\/upload$/, async ({ user, form }) => {
    const article = findArticle(Number(form?.get('articleId')));
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Nie przesłano żadnego pliku.');
    if (user.role === Role.AUTHOR && article.authorId !== user.id) throw new HttpError(403, 'Brak uprawnień. Nie możesz dodawać plików do cudzych artykułów.');
    if (!['image/jpeg', 'image/png', 'image/gif', 'application/pdf'].includes(file.type)) {
      throw new HttpError(400, 'Niedozwolony typ pliku. Możesz wgrywać tylko obrazy (JPEG, PNG, GIF) oraz pliki PDF.');
    }
    if (file.size > 5 * 1024 * 1024) throw new HttpError(400, 'Plik jest za duży. Maksymalny rozmiar to 5 MB.');
    const upload = {
      id: db.nextId++, articleId: article.id, filename: file.name, filepath: await readAsDataUrl(file),
      mimetype: file.type, size: file.size, uploadedAt: now(),
    };
    db.uploads.push(upload);
    log(user.id, 'ARTICLE_UPLOAD', `Wgrano załącznik "${file.name}" do artykułu ID:${article.id}`);
    return { upload };
  }],
  ['GET', /^\/articles\/(\d+)$/, ({ id }) => {
    const article = findArticle(id);
    article.views += 1;
    save();
    return {
      article: {
        ...listItem(article),
        comments: forArticle(db.comments, id).map(withUser),
        history: forArticle(db.history, id).map(withUser),
      },
    };
  }],
  ['PATCH', /^\/articles\/(\d+)$/, ({ user, id, json }) => {
    const article = findArticle(id);
    assertCanEdit(user, article);
    if (user.role === Role.AUTHOR && json.reviewerId !== undefined && json.reviewerId !== article.reviewerId) {
      throw new HttpError(400, 'Brak uprawnień. Recenzenta przypisuje redaktor lub administrator.');
    }
    validateArticle(json);
    if ((['title', 'lead', 'content'] as const).some((key) => json[key] !== undefined && json[key] !== article[key])) {
      saveVersion(article, user.id);
    }
    const editable = ['title', 'lead', 'content', 'category', 'reviewerId', 'metaTitle', 'metaDescription', 'metaImage'];
    Object.assign(article, Object.fromEntries(Object.entries(json).filter(([key]) => editable.includes(key))), { updatedAt: now() });
    addHistory(id, user.id, article.status, article.status, 'Zaktualizowano treść lub parametry artykułu.');
    return { article: listItem(article) };
  }],
  ['PATCH', /^\/articles\/(\d+)\/status$/, ({ user, id, json }) => {
    const article = findArticle(id);
    changeStatus(user, article, json.status as ArticleStatus, text(json.comment), text(json.scheduledAt) || null);
    return { article: listItem(article) };
  }],
  ['POST', /^\/articles\/(\d+)\/comments$/, ({ user, id, json }) => {
    const article = findArticle(id);
    if (text(json.content).length < 2) throw new HttpError(400, 'Treść komentarza musi mieć co najmniej 2 znaki.');
    const comment = { id: db.nextId++, articleId: id, userId: user.id, content: text(json.content), createdAt: now() };
    db.comments.push(comment);
    [article.authorId, article.reviewerId]
      .filter((recipient): recipient is number => recipient !== null && recipient !== user.id)
      .forEach((recipient) => notify(recipient, 'Nowy komentarz 💬', `${user.name} dodał(a) komentarz do artykułu „${article.title}”.`));
    emit('comment_added', { articleId: id, comment: withUser(comment) });
    return { comment: withUser(comment) };
  }],
  ['GET', /^\/articles\/(\d+)\/versions$/, ({ id }) => ({
    versions: forArticle(db.versions, id).sort((a, b) => b.versionNumber - a.versionNumber).map(withUser),
  })],
  ['POST', /^\/articles\/(\d+)\/versions\/(\d+)\/rollback$/, ({ user, id, subId }) => {
    const article = findArticle(id);
    assertCanEdit(user, article);
    const version = db.versions.find((v) => v.id === subId && v.articleId === id);
    if (!version) throw new HttpError(400, 'Wybrana wersja nie istnieje lub nie należy do tego artykułu.');
    saveVersion(article, user.id);
    const { title, lead, content, versionNumber } = version;
    Object.assign(article, { title, lead, content, updatedAt: now() });
    addHistory(id, user.id, article.status, article.status, `Przywrócono treść z wersji historycznej nr ${versionNumber}.`);
    log(user.id, 'ARTICLE_ROLLBACK', `Przywrócono artykuł ID:${id} do wersji nr ${versionNumber}`);
    return { article: listItem(article) };
  }],
];

async function respond(config: InternalAxiosRequestConfig): Promise<unknown> {
  const method = (config.method ?? 'get').toUpperCase();
  const path = config.url ?? '';
  const json = typeof config.data === 'string' ? JSON.parse(config.data) : {};

  const publicRoute = publicRoutes[`${method} ${path}`];
  if (publicRoute) return publicRoute(json);

  const token = String(config.headers.get('Authorization') ?? '').replace(`Bearer ${TOKEN_PREFIX}`, '');
  const user = db.users.find((u) => String(u.id) === token);
  if (!user) throw new HttpError(401, 'Sesja wygasła. Zaloguj się ponownie.');

  for (const [routeMethod, pattern, handler] of routes) {
    const match = method === routeMethod && path.match(pattern);
    if (match) {
      return handler({ user, json, form: config.data instanceof FormData ? config.data : null, id: Number(match[1]), subId: Number(match[2]) });
    }
  }
  throw new HttpError(404, 'Ta funkcja nie jest dostępna w wersji demo.');
}

const adapter: AxiosAdapter = async (config) => {
  const response = (status: number, data: unknown): AxiosResponse =>
    ({ status, statusText: '', data, headers: new AxiosHeaders(), config });
  try {
    const result = await respond(config);
    if (config.method !== 'get') save();
    // Kopia, żeby React nie dostał obiektów, które demo później modyfikuje
    return response(200, structuredClone({ success: true, ...(result as object) }));
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const message = (error as Error).message;
    throw new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, null, response(status, { success: false, message }));
  }
};

export function installDemoServer() {
  api.defaults.adapter = adapter;
  setSocketFactory(createDemoSocket);
  publishDue();
  setInterval(publishDue, WORKER_INTERVAL);

  showDemoBanner('https://github.com/TechniKsawery/editorial-workflow-automation', () => {
    [STORAGE_KEY, SESSION_KEY].forEach((key) => localStorage.removeItem(key));
    Object.keys(localStorage).filter((key) => key.startsWith('wmedia-autosave-')).forEach((key) => localStorage.removeItem(key));
    db = createDemoDb();
    window.location.reload();
  });
}
