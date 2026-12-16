import { Router } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { validarJwt } from '@/middlewares/validar_jwt.middleware';

const router = Router();

// Public health check — mounted before validarJwt, no auth required.
router.get('/health', (_req, res) => {
  res.status(200).json(ok({ status: 'up' }));
});

// Everything else under /api/v1 requires a valid, still-active session.
// PUBLIC_PATHS inside validarJwt carries the exact-path allowlist (health,
// future login route) so this stays a single global gate per prefix.
router.use(validarJwt);

// No business-module routes are registered in this scaffold (see Scope
// Exclusion requirement). This 404 handler only covers requests that
// reach this router, pass auth, but match none of its routes.
router.use((req, res) => {
  res.status(404).json(fail(`Not Found: ${req.originalUrl}`, 404));
});

export default router;
