import { Router } from 'express';
import {
  addItem,
  cancelItemAuthorized,
  cancelOrder,
  create,
  getById,
  list,
  markItemDelivered,
  mergeTables,
  moveTable,
  nextNumber,
  recalculateTotals,
  removeItem,
  requestAccount,
  resumeOrder,
  sendToKitchen,
  transferItems,
  updateItemQuantity,
} from '@/controllers/operation/orders.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  AddOrderItemDto,
  CancelOrderDto,
  CancelOrderItemAuthorizedDto,
  CreateOrderDto,
  GetOrdersFiltersDto,
  MergeTablesDto,
  MoveTableDto,
  TransferOrderItemsDto,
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
 *
 * ORDER LIFECYCLE / ACTIONS [RMS Módulo 10/11, secciones 13.5, CU-01,
 * CU-02, CU-08] adds 9 action routes below — PR 3/5. Same literal-before-
 * param rule: `/items/:idItem/...` sub-routes (cancel-authorized,
 * mark-delivered) use the same distinct `/items/` literal first segment
 * already established above, since `ps_cancel_order_item_authorized`/
 * `ps_mark_item_delivered` only take `p_id_order_item`, never the parent
 * order id. `/merge-tables` and `/transfer-items` are registered BEFORE
 * `/:id` so those literal first segments are never swallowed by the
 * `/:id` param route, since `ps_merge_tables`/`ps_transfer_order_items`
 * take two order ids / an item-id array respectively, not a single
 * `:id` route param.
 */
const router = Router();

router.post('/merge-tables', validateDto(MergeTablesDto), mergeTables);
router.post('/transfer-items', validateDto(TransferOrderItemsDto), transferItems);
router.get('/next-number/:idBranch', nextNumber);
router.get('/:id', getById);
router.get('/', validateQueryDto(GetOrdersFiltersDto), list);
router.post('/', validateDto(CreateOrderDto), create);
router.post('/:id/recalculate-totals', recalculateTotals);
router.post('/:id/items', validateDto(AddOrderItemDto), addItem);
router.patch('/items/:idItem', validateDto(UpdateOrderItemQuantityDto), updateItemQuantity);
router.delete('/items/:idItem', removeItem);
router.post(
  '/items/:idItem/cancel-authorized',
  validateDto(CancelOrderItemAuthorizedDto),
  cancelItemAuthorized,
);
router.post('/items/:idItem/mark-delivered', markItemDelivered);
router.post('/:id/send-to-kitchen', sendToKitchen);
router.post('/:id/request-account', requestAccount);
router.post('/:id/resume', resumeOrder);
router.post('/:id/cancel', validateDto(CancelOrderDto), cancelOrder);
router.post('/:id/move-table', validateDto(MoveTableDto), moveTable);

export default router;
