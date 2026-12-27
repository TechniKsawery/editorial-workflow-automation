// ==============================================================================
// BŁĘDY POKAZYWANE KLIENTOWI
// ==============================================================================
// Reguły biznesowe w serwisach rzucają zwykły `Error` z komunikatem dla użytkownika.
// Każdy inny błąd (Prisma, TypeError itd.) zawiera szczegóły techniczne, np. zapytanie
// do bazy i ścieżki plików, więc trafia tylko do logu serwera.

const GENERIC_MESSAGE = 'Wewnętrzny błąd serwera.';

export function publicErrorMessage(error: unknown): string {
  if (error instanceof Error && error.constructor === Error) {
    return error.message;
  }
  console.error('[Błąd wewnętrzny]', error);
  return GENERIC_MESSAGE;
}
