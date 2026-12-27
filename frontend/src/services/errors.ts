import { isAxiosError } from 'axios';

/**
 * Komunikat błędu odesłany przez serwer. Dla błędów 4xx konkretną przyczynę niosą pola
 * `errors` (walidacja) i `error` (np. brak uprawnień do zmiany statusu), a `message` jest ogólne.
 */
export const serverMessage = (error: unknown): string | undefined => {
  if (!isAxiosError<{ message?: string; error?: string; errors?: { message: string }[] }>(error) || !error.response) return undefined;
  const { status, data } = error.response;
  return (status < 500 && (data?.errors?.[0]?.message || data?.error)) || data?.message;
};
