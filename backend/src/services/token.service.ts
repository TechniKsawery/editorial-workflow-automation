// ==============================================================================
// TOKEN SERVICE
// ==============================================================================
// Wspólna weryfikacja tokenu JWT dla żądań HTTP oraz połączeń Socket.IO.

import * as jwt from 'jsonwebtoken';
import prisma from '../repositories/prisma';
import { getJwtSecret } from '../config/jwt';
import { Role, UserPayload } from '../types';

/**
 * Sprawdza podpis i ważność tokenu, a dane użytkownika (w tym rolę) pobiera z bazy.
 * Zwraca null, gdy token jest nieprawidłowy lub konto już nie istnieje.
 */
export async function findUserByToken(token: string): Promise<UserPayload | null> {
  let userId: number;
  try {
    userId = (jwt.verify(token, getJwtSecret()) as UserPayload).id;
  } catch {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, name: true }
  });
  return user ? { ...user, role: user.role as Role } : null;
}
