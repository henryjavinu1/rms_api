import { Router } from 'express';
import {
  closePhysicalTake,
  createPhysicalTake,
  getPhysicalTakeProducts,
  registerCount,
} from '@/controllers/inventory/physicalTake.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import {
  ClosePhysicalTakeDto,
  CreatePhysicalTakeDto,
  RegisterPhysicalCountDto,
} from '@/models/inventory/physicalTake.dto';

/**
 * PHYSICAL TAKE (toma física) [RMS Módulo 7], mounted at
 * `/inventory/physical-takes`. Groups all 4 functions from the same SQL
 * zone (lines 1360-1453) into one flat router — same "group small,
 * tightly-related concepts" judgment used for stock/kardex in PR-09.
 */
const router = Router();

router.post('/', validateDto(CreatePhysicalTakeDto), createPhysicalTake);
router.get('/:id/products', getPhysicalTakeProducts);
router.post('/:id/count', validateDto(RegisterPhysicalCountDto), registerCount);
router.post('/:id/close', validateDto(ClosePhysicalTakeDto), closePhysicalTake);

export default router;
