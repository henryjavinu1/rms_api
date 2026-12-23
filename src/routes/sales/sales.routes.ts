import { Router } from 'express';
import { getById, list, register } from '@/controllers/sales/sales.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { GetSalesFiltersDto, RegisterSaleDto } from '@/models/sales/sales.dto';

/**
 * SALES, mounted at `/sales`. Groups 4 of the 11 `sales.*` functions from
 * `07_sales.sql` — sales-module, phase 8/9 of the rms_api plan, PR 1/2
 * (register sale + queries). `fn_get_active_fiscal_authorization`/
 * `fn_generate_invoice_number` are internal helpers consumed only by
 * `ps_register_sale` (see `sales.dto.ts` header) — not routed here.
 */
const router = Router();

router.get('/', validateQueryDto(GetSalesFiltersDto), list);
router.post('/', validateDto(RegisterSaleDto), register);
router.get('/:id', getById);

export default router;
