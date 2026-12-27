// ==============================================================================
// CRYPTO SERVICE (Natywne Hashowanie Haseł)
// ==============================================================================
// Ten plik zawiera funkcje do bezpiecznego hashowania i weryfikacji haseł
// przy użyciu wbudowanego w Node.js modułu 'crypto' i standardu PBKDF2 (SHA512).
// Rozwiązanie to jest bezpieczne, wydajne i eliminuje konieczność instalacji
// zewnętrznych modułów natywnych (jak bcrypt), które wymagają kompilacji C++.

import * as crypto from 'crypto';

// Liczba iteracji zalecana przez OWASP dla PBKDF2-SHA512
const ITERATIONS = 210000;
// Starsze konta mają hash w formacie "sól:hash" liczony z 10 000 iteracji - nadal działają
const LEGACY_ITERATIONS = 10000;

const derive = (password: string, salt: string, iterations: number): Buffer =>
  crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512');

/**
 * Hashuje hasło tekstowe za pomocą PBKDF2.
 * Zwraca ciąg znaków w formacie "iteracje:sól:hash" (sól i hash szesnastkowo).
 * 
 * @param password Hasło w czystym tekście
 */
export function hashPassword(password: string): string {
  // Generowanie losowej, unikalnej soli o długości 16 bajtów
  const salt = crypto.randomBytes(16).toString('hex');
  
  const hash = derive(password, salt, ITERATIONS).toString('hex');
  
  // Łączymy części dwukropkiem, aby móc je zapisać w jednym polu w bazie
  return `${ITERATIONS}:${salt}:${hash}`;
}

/**
 * Porównuje podane hasło w czystym tekście z hashem zapisanym w bazie.
 * Zwraca true, jeśli hasła są zgodne, w przeciwnym razie false.
 * 
 * @param password Hasło wpisane przez użytkownika
 * @param storedValue Wartość z bazy w formacie "iteracje:sól:hash" (lub starszym "sól:hash")
 */
export function comparePassword(password: string, storedValue: string): boolean {
  try {
    const parts = storedValue.split(':');
    if (parts.length !== 2 && parts.length !== 3) {
      return false;
    }
    
    const iterations = parts.length === 3 ? parseInt(parts[0]) : LEGACY_ITERATIONS;
    const [salt, originalHash] = parts.slice(-2);
    
    // Hashujemy podane hasło przy użyciu tej samej soli i parametrów
    const hash = derive(password, salt, iterations);
    const original = Buffer.from(originalHash, 'hex');
    
    // Porównanie w stałym czasie nie zdradza, ile znaków się zgadza
    return hash.length === original.length && crypto.timingSafeEqual(hash, original);
  } catch (error) {
    // W przypadku błędu (np. niepoprawnego formatu w bazie) zwracamy false
    return false;
  }
}
