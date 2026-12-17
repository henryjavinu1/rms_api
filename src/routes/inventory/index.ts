import { Router } from 'express';
import branchRoutes from '@/routes/inventory/branch.routes';
import categoriesRoutes from '@/routes/inventory/categories.routes';
import internalLocationsRoutes from '@/routes/inventory/internalLocations.routes';
import modifierGroupsRoutes from '@/routes/inventory/modifierGroups.routes';
import modifiersRoutes from '@/routes/inventory/modifiers.routes';
import physicalTakeRoutes from '@/routes/inventory/physicalTake.routes';
import productsRoutes from '@/routes/inventory/products.routes';
import purchaseOrdersRoutes from '@/routes/inventory/purchaseOrders.routes';
import { purchaseReceiptByIdRouter } from '@/routes/inventory/purchaseReceipts.routes';
import recipesRoutes from '@/routes/inventory/recipes.routes';
import stockRoutes from '@/routes/inventory/stock.routes';
import suppliersRoutes from '@/routes/inventory/suppliers.routes';
import unitsRoutes from '@/routes/inventory/units.routes';
import warehousesRoutes from '@/routes/inventory/warehouses.routes';
import warehouseTypesRoutes from '@/routes/inventory/warehouseTypes.routes';

// This file aggregates every inventory-module sub-router. Mounted once as
// `/inventory` from `src/routes/index.ts`, behind the global `validarJwt`
// gate. `supplierContacts.routes.ts`/`supplierBankAccounts.routes.ts` are
// NOT listed here — they are mounted nested inside `suppliers.routes.ts`
// (see that file), same pattern as PR-05's `productImages.routes.ts`
// nested under `products.routes.ts`. `purchaseReceipts.routes.ts`'s
// order-scoped list/create router is likewise mounted nested inside
// `purchaseOrders.routes.ts` (`/purchase-orders/:idPurchaseOrder/receipts`)
// — only its flat, non-order-scoped `purchaseReceiptByIdRouter`
// (`fn_get_purchase_receipt_by_id_full`) is mounted here directly, at
// `/purchase-receipts`. This is the final PR (13/13) of the
// inventory-module — all 90 functions are now routed (see PR-13 apply
// progress for the full coverage audit).
const router = Router();

router.use('/branch', branchRoutes);
router.use('/units', unitsRoutes);
router.use('/categories', categoriesRoutes);
router.use('/products', productsRoutes);
router.use('/recipes', recipesRoutes);
router.use('/modifier-groups', modifierGroupsRoutes);
router.use('/modifiers', modifiersRoutes);
router.use('/warehouse-types', warehouseTypesRoutes);
router.use('/warehouses', warehousesRoutes);
router.use('/internal-locations', internalLocationsRoutes);
router.use('/stock', stockRoutes);
router.use('/physical-takes', physicalTakeRoutes);
router.use('/suppliers', suppliersRoutes);
router.use('/purchase-orders', purchaseOrdersRoutes);
router.use('/purchase-receipts', purchaseReceiptByIdRouter);

export default router;
