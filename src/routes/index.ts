import { Router } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { validarJwt } from '@/middlewares/validar_jwt.middleware';
import cashRegistersRoutes from '@/routes/cashRegisters';
import configRoutes from '@/routes/config';
import customersRoutes from '@/routes/customers';
import inventoryRoutes from '@/routes/inventory';
import operationRoutes from '@/routes/operation';
import salesRoutes from '@/routes/sales';
import securityRoutes from '@/routes/security';

const router = Router();

// Public health check — mounted before validarJwt, no auth required.
router.get('/health', (_req, res) => {
  res.status(200).json(ok({ status: 'up' }));
});

// Everything else under /api/v1 requires a valid, still-active session.
// PUBLIC_PATHS inside validarJwt carries the exact-path allowlist (health,
// security/auth/login, security/auth/login-pin) so this stays a single
// global gate per prefix — security/auth/* is mounted AFTER validarJwt on
// purpose: future protected security routes (PR-2..8) stay JWT-gated by
// default, only the two exact auth paths bypass it via PUBLIC_PATHS.
router.use(validarJwt);

router.use('/security', securityRoutes);
router.use('/config', configRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/customers', customersRoutes);
router.use('/operation', operationRoutes);
router.use('/cash-registers', cashRegistersRoutes);
router.use('/sales', salesRoutes);

// This 404 handler only covers requests that reach this router, pass
// auth, but match none of its routes.
router.use((req, res) => {
  res.status(404).json(fail(`Not Found: ${req.originalUrl}`, 404));
});

export default router;
