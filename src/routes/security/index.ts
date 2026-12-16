import { Router } from 'express';
import authRoutes from '@/routes/security/auth.routes';
import usersRoutes from '@/routes/security/users.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);

export default router;
