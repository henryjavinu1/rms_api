import { Router } from 'express';
import {
  confirm,
  create,
  dispatch,
  getByOrder,
  getDispatchBoard,
  list,
  reportNotDelivered,
  settle,
} from '@/controllers/operation/delivery.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateDeliveryOrderDto,
  DispatchDeliveryDto,
  GetDeliveriesFiltersDto,
  ReportDeliveryNotDeliveredDto,
  SettleDeliveryDto,
} from '@/models/operation/delivery.dto';

/**
 * DELIVERY / DOMICILIOS [RMS Módulo 12, secciones 15, CU-07], mounted at
 * `/operation/delivery`. Groups the 8 `operation.*` functions from
 * `05_operation.sql` (lines 793-975, end of file) — operation-module,
 * phase 6/9 of the rms_api plan, PR 5/5 (delivery), the LAST PR closing
 * out the full operation module (41 functions).
 *
 * `/by-order/:idOrder`, `/dispatch-board/:idBranch` use distinct literal
 * first segments, same disambiguation-by-literal-prefix rule already
 * applied throughout this module (`orders.routes.ts`'s `/next-number/:idBranch`,
 * `kitchen.routes.ts`'s `/tickets/:idStation`) — no bare `/:id` route
 * exists in this sub-router, so no ambiguity risk.
 */
const router = Router();

router.get('/by-order/:idOrder', getByOrder);
router.get('/dispatch-board/:idBranch', getDispatchBoard);
router.get('/', validateQueryDto(GetDeliveriesFiltersDto), list);
router.post('/', validateDto(CreateDeliveryOrderDto), create);
router.post('/:idOrder/dispatch', validateDto(DispatchDeliveryDto), dispatch);
router.post('/:idOrder/confirm', confirm);
router.post('/:idOrder/settle', validateDto(SettleDeliveryDto), settle);
router.post(
  '/:idOrder/not-delivered',
  validateDto(ReportDeliveryNotDeliveredDto),
  reportNotDelivered,
);

export default router;
