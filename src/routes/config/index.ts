import { Router } from 'express';
import operationSettingsRoutes from '@/routes/config/operationSettings.routes';
import printersRoutes from '@/routes/config/printers.routes';
import stationsRoutes from '@/routes/config/stations.routes';

const router = Router();

router.use('/printers', printersRoutes);
router.use('/stations', stationsRoutes);
router.use('/operation-settings', operationSettingsRoutes);

export default router;
