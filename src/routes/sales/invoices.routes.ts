import { Router } from 'express';
import {
  createFiscalNote,
  getById,
  list,
  voidFiscalNote,
  voidInvoice,
} from '@/controllers/sales/invoices.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateFiscalNoteDto,
  GetInvoicesFiltersDto,
  VoidFiscalNoteDto,
  VoidInvoiceDto,
} from '@/models/sales/invoices.dto';

/**
 * INVOICES + FISCAL NOTES, mounted at `/sales/invoices`. Groups the
 * remaining 5 of the 11 `sales.*` functions from `07_sales.sql` —
 * sales-module, phase 8/9 of the rms_api plan, PR 2/2 (FINAL PR of the
 * module). `fn_get_active_fiscal_authorization`/`fn_generate_invoice_number`
 * are internal helpers consumed only by `ps_register_sale`/
 * `ps_create_fiscal_note` (see `invoices.dto.ts` header) — not routed here.
 *
 * `/fiscal-notes/:idNote/void` is nested under this same router (not a
 * separate `fiscal-notes` aggregator) — fiscal notes are always created
 * from an invoice (`POST /:id/fiscal-notes`) and this module only has one
 * additional fiscal-note action (void), not enough standalone surface to
 * warrant a third route file for a 7-function module.
 *
 * Route-ordering discipline (literal-prefixed paths before `/:id`) same as
 * `recipes.routes.ts`/`stock.routes.ts` — `/fiscal-notes/:idNote/void` is
 * registered before `/:id` so Express never matches `fiscal-notes` as an
 * `:id` value.
 */
const router = Router();

router.post('/fiscal-notes/:idNote/void', validateDto(VoidFiscalNoteDto), voidFiscalNote);
router.get('/', validateQueryDto(GetInvoicesFiltersDto), list);
router.get('/:id', getById);
router.post('/:id/void', validateDto(VoidInvoiceDto), voidInvoice);
router.post('/:id/fiscal-notes', validateDto(CreateFiscalNoteDto), createFiscalNote);

export default router;
