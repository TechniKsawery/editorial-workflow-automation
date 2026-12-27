// ==============================================================================
// AUTHENTICATION ROUTES
// ==============================================================================
// Definicje tras (endpointów) HTTP dla modułu autoryzacji.

import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';
import { authLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody, requireNumericId } from '../middlewares/validation.middleware';
import { registerSchema, loginSchema } from '../validators/auth.validator';

const router = Router();

router.param('id', requireNumericId);

// Rejestracja nowego konta
router.post('/register', authLimiter, validateBody(registerSchema), authController.register);

// Logowanie użytkownika
router.post('/login', authLimiter, validateBody(loginSchema), authController.login);

// Pobieranie profilu aktualnie zalogowanego użytkownika (wymaga tokena JWT)
router.get('/me', authenticateJWT, authController.me);

// Trasy powiadomień użytkownika
router.get('/notifications', authenticateJWT, authController.getNotifications);
router.patch('/notifications/:id/read', authenticateJWT, authController.markNotificationRead);
router.patch('/notifications/read-all', authenticateJWT, authController.markAllNotificationsRead);

export default router;
