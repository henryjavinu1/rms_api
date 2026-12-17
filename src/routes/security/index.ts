import { Router } from 'express';
import auditLogRoutes from '@/routes/security/auditLog.routes';
import authRoutes from '@/routes/security/auth.routes';
import catalogsRoutes from '@/routes/security/catalogs.routes';
import companyTaxProfileRoutes from '@/routes/security/companyTaxProfile.routes';
import employeesRoutes from '@/routes/security/employees.routes';
import fiscalAuthorizationsRoutes from '@/routes/security/fiscalAuthorizations.routes';
import paymentMethodsRoutes from '@/routes/security/paymentMethods.routes';
import rolesRoutes from '@/routes/security/roles.routes';
import taxRatesRoutes from '@/routes/security/taxRates.routes';
import usersRoutes from '@/routes/security/users.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/roles', rolesRoutes);
router.use('/employees', employeesRoutes);
router.use('/company-tax-profile', companyTaxProfileRoutes);
router.use('/tax-rates', taxRatesRoutes);
router.use('/payment-methods', paymentMethodsRoutes);
router.use('/fiscal-authorizations', fiscalAuthorizationsRoutes);
router.use('/audit-log', auditLogRoutes);
router.use('/catalogs', catalogsRoutes);

export default router;
