import { Router } from 'express';
import {
  changeStatus,
  create,
  getById,
  getFilters,
} from '@/controllers/inventory/purchaseOrders.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  ChangePurchaseOrderStatusDto,
  CreatePurchaseOrderDto,
  GetPurchaseOrdersFiltersDto,
} from '@/models/inventory/purchaseOrders.dto';
import purchaseReceiptsRoutes from '@/routes/inventory/purchaseReceipts.routes';

/**
 * PURCHASE ORDERS [RMS Módulo 17, sección 20.5], mounted at
 * `/inventory/purchase-orders`. Groups the 4 purchase-order functions
 * from `03_inventory.sql` (lines 1650-1772) into one flat router — same
 * "group small, tightly-related concepts" judgment used throughout this
 * module (recipes PR-06, stock/kardex PR-09, physical-take PR-10).
 */
const router = Router();

router.get('/', validateQueryDto(GetPurchaseOrdersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreatePurchaseOrderDto), create);
router.patch('/:id/status', validateDto(ChangePurchaseOrderStatusDto), changeStatus);

/**
 * PURCHASE RECEIPTS, nested under its owning order — both
 * `fn_get_purchase_receipts_by_order` and `ps_create_purchase_receipt`
 * scope by `p_id_purchase_order` (see `purchaseReceipts.routes.ts`
 * header), so `/purchase-orders/:idPurchaseOrder/receipts` mirrors that
 * ownership instead of a flat `/purchase-receipts?idPurchaseOrder=...`
 * route. The single-receipt-by-id lookup (`fn_get_purchase_receipt_by_id_full`,
 * NOT order-scoped) is mounted separately, flat, at `/purchase-receipts/:id`
 * in `routes/inventory/index.ts`.
 */
router.use('/:idPurchaseOrder/receipts', purchaseReceiptsRoutes);

export default router;
