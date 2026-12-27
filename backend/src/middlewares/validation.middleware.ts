// ==============================================================================
// VALIDATION MIDDLEWARE
// ==============================================================================
// Ten middleware automatycznie waliduje treść zapytania (req.body) przy użyciu
// biblioteki Zod. Zwraca błędy walidacji w zunifikowanym formacie JSON.

import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodType } from 'zod';

/**
 * Middleware walidujący req.body na podstawie schematu Zod.
 * Zwraca status 400 z tablicą błędów, jeśli dane są niepoprawne.
 */
export const validateBody = (schema: ZodType) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Walidacja asynchroniczna
      await schema.parseAsync(req.body);
      return next();
    } catch (error) {
      // Jeśli Zod rzuci błąd walidacji, mapujemy go na przejrzysty format
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          message: 'Błąd walidacji danych wejściowych.',
          errors: error.issues.map((err) => ({
            field: err.path.join('.'),
            message: err.message
          }))
        });
      }
      
      return res.status(400).json({
        success: false,
        message: 'Nieprawidłowe dane wejściowe.'
      });
    }
  };
};

/**
 * Handler dla `router.param`: identyfikator w adresie musi być dodatnią liczbą całkowitą.
 */
export const requireNumericId = (_req: Request, res: Response, next: NextFunction, value: string) => {
  if (!/^[1-9]\d{0,8}$/.test(value)) {
    return res.status(400).json({
      success: false,
      message: 'Nieprawidłowy identyfikator.'
    });
  }
  return next();
};
