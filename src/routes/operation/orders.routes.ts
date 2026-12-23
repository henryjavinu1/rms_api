import { Router } from 'express';
import {
  addItem,
  create,
  getById,
  list,
  nextNumber,
  recalculateTotals,
  removeItem,
  updateItemQuantity,
} from '@/controllers/operation/orders.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  AddOrderItemDto,
  CreateOrderDto,
  GetOrdersFiltersDto,
  UpdateOrderItemQuantityDto,
} from '@/models/operation/orders.dto';

/**
 * ORDERS CORE [RMS Módulo 10, sección 13], mounted at
 * `/operation/orders`. Groups 8 `operation.*` functions from
 * `05_operation.sql` (lines 200-446) — operation-module, phase 6/9 of the
 * rms_api plan, PR 2/5 (orders core).
 *
 * `/next-number/:idBranch` is registered BEFORE `/:id` so the literal
 * first segment `next-number` never gets swallowed by the `/:id` param
 * route — same literal-before-param ordering rule already applied to
 * `/:id/reserve` etc. in `tables.routes.ts` (PR 1/5), just on the first
 * segment here instead of the second.
 *
 * Item sub-routes use the distinct literal first segment `/items/:idItem`
 * (not nested under `/:id/items/:idItem`) because `ps_update_order_item_quantity`/
 * `ps_remove_order_item` only take `p_id_order_item` — they do not need
 * (and the SQL functions do not take) the parent order id at all, so
 * nesting it in the path would be a param this router never forwards.
 */
const router = Router();

router.get('/next-number/:idBranch', nextNumber);
router.get('/:id', getById);
router.get('/', validateQueryDto(GetOrdersFiltersDto), list);
router.post('/', validateDto(CreateOrderDto), create);
router.post('/:id/recalculate-totals', recalculateTotals);
router.post('/:id/items', validateDto(AddOrderItemDto), addItem);
router.patch('/items/:idItem', validateDto(UpdateOrderItemQuantityDto), updateItemQuantity);
router.delete('/items/:idItem', removeItem);

export default router;
