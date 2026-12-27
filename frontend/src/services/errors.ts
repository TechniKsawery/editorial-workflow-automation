import { isAxiosError } from 'axios';

/** Komunikat błędu odesłany przez serwer (`{ message }`). */
export const serverMessage = (error: unknown): string | undefined =>
  isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
