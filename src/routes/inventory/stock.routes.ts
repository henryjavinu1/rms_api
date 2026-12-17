import { Router } from 'express';
import {
  createManualMovement,
  getKardexFilters,
  getKardexTotals,
  getProductStockDetail,
  getSummaryCounters,
  postMovement,
  voidManualMovement,
} from '@/controllers/inventory/stock.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateManualMovementDto,
  GetKardexFiltersDto,
  GetKardexTotalsDto,
  PostStockMovementDto,
  VoidManualMovementDto,
} from '@/models/inventory/stock.dto';

/**
 * STOCK / KARDEX / MOVEMENTS [RMS Módulo 7], mounted at `/inventory/stock`.
 * Groups all 7 functions from the same SQL zone (lines 1163-1354) into one
 * flat router — same "group small, tightly-related concepts" judgment used
 * for recipes in PR-06. `fn_get_summary_counters`'s single optional filter
 * (`idWarehouse`) is read directly off `req.query` in the controller, no
 * DTO/`validateQueryDto` needed for that one (same minimal-DTO judgment as
 * `recipes.routes.ts#getUsage`).
 *
 * Static segments (`/summary-counters`, `/movements`, `/movements/manual`)
 * registered before any `:idProduct`/`:idMovement` param route, same
 * ordering discipline as `recipes.routes.ts` — avoids any literal-vs-param
 * route collision regardless of Express's own registration-order
 * resolution.
 */
const router = Router();

router.get('/summary-counters', getSummaryCounters);
router.post('/movements', validateDto(PostStockMovementDto), postMovement);
router.post('/movements/manual', validateDto(CreateManualMovementDto), createManualMovement);
router.post('/movements/:idMovement/void', validateDto(VoidManualMovementDto), voidManualMovement);
router.get('/:idProduct/detail', getProductStockDetail);
router.get('/:idProduct/kardex', validateQueryDto(GetKardexFiltersDto), getKardexFilters);
router.get('/:idProduct/kardex/totals', validateQueryDto(GetKardexTotalsDto), getKardexTotals);

export default router;
