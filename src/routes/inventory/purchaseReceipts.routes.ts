import { Router } from 'express';
import {
  create,
  getById,
  listByOrder,
} from '@/controllers/inventory/purchaseReceipts.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { CreatePurchaseReceiptDto } from '@/models/inventory/purchaseReceipts.dto';

/**
 * PURCHASE RECEIPTS [RMS Módulo 17, sección 20.5-20.6]. `fn_get_purchase_receipts_by_order`
 * and `ps_create_purchase_receipt` both scope by `p_id_purchase_order`
 * (confirmed from `03_inventory.sql` lines 1776-1891), so `list`/`create`
 * are mounted nested here (`mergeParams: true`), at
 * `/purchase-orders/:idPurchaseOrder/receipts` — same ownership-nesting
 * criterion as PR-05's `/products/:idProduct/images` and PR-12's
 * `/suppliers/:idSupplier/contacts`.
 *
 * `fn_get_purchase_receipt_by_id_full` is NOT order-scoped (`p_id_purchase_receipt`
 * only) — its `getById` route is mounted separately, flat, at
 * `/purchase-receipts/:id` in `routes/inventory/index.ts`. This router
 * only exposes the two order-scoped endpoints; `getById` is wired directly
 * onto a second flat router built at the bottom of this file.
 */
const router = Router({ mergeParams: true });

router.get('/', listByOrder);
router.post('/', validateDto(CreatePurchaseReceiptDto), create);

export default router;

/**
 * Flat, non-nested router for `GET /purchase-receipts/:id`
 * (`fn_get_purchase_receipt_by_id_full`) — mounted at `/purchase-receipts`
 * directly from `routes/inventory/index.ts`, sibling to the nested router
 * exported above.
 */
export const purchaseReceiptByIdRouter = Router();
purchaseReceiptByIdRouter.get('/:id', getById);
