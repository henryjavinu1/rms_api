import { Router } from 'express';
import authRoutes from '@/routes/security/auth.routes';
import catalogsRoutes from '@/routes/security/catalogs.routes';
import employeesRoutes from '@/routes/security/employees.routes';
import rolesRoutes from '@/routes/security/roles.routes';
import usersRoutes from '@/routes/security/users.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/roles', rolesRoutes);
router.use('/employees', employeesRoutes);
router.use('/catalogs', catalogsRoutes);

export default router;
