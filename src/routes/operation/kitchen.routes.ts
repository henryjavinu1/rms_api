import { Router } from 'express';
import {
  getMonitor,
  getTicketsByStation,
  recoverItem,
  updateItemStatus,
} from '@/controllers/operation/kitchen.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { GetKitchenTicketsByStationDto, UpdateItemKitchenStatusDto } from '@/models/operation/kitchen.dto';

/**
 * COCINA (KDS) [RMS Módulo 13, sección 16], mounted at
 * `/operation/kitchen`. Groups the 4 `operation.*` functions from
 * `05_operation.sql` (lines 716-791) — operation-module, phase 6/9 of the
 * rms_api plan, PR 4/5 (kitchen).
 *
 * `/tickets/:idStation` and `/monitor/:idBranch` use distinct literal
 * first segments, same disambiguation-by-literal-prefix rule already
 * applied throughout this module (`orders.routes.ts`'s `/items/:idItem`,
 * `/next-number/:idBranch`) — no ambiguity risk here since there is no
 * bare `/:id` route in this sub-router at all.
 */
const router = Router();

router.get(
  '/tickets/:idStation',
  validateQueryDto(GetKitchenTicketsByStationDto),
  getTicketsByStation,
);
router.get('/monitor/:idBranch', getMonitor);
router.patch('/items/:idItem/status', validateDto(UpdateItemKitchenStatusDto), updateItemStatus);
router.post('/items/:idItem/recover', recoverItem);

export default router;
