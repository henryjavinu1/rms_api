import { Router } from 'express';
import {
  close,
  forceClose,
  getActiveSession,
  getExpectedAmount,
  getMovementsDetail,
  getPendingBeforeClose,
  getSalesByPaymentMethod,
  list,
  open,
} from '@/controllers/cashRegisters/sessions.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CloseCashRegisterSessionDto,
  ForceCloseSessionDto,
  GetSessionsFiltersDto,
  OpenCashRegisterSessionDto,
} from '@/models/cashRegisters/sessions.dto';

/**
 * SESSIONS, mounted at `/cash-registers/sessions`. Groups the 9
 * `cash_registers.*` session functions from `06_cash_registers.sql`
 * (lines 159-345, `-- SESSIONS [RMS 22.3-22.6]`) — cash-registers-module,
 * phase 7/9 of the rms_api plan, PR 2/3.
 */
const router = Router();

router.get('/active/:idCashRegister', getActiveSession);
router.get('/', validateQueryDto(GetSessionsFiltersDto), list);
router.post('/', validateDto(OpenCashRegisterSessionDto), open);
router.get('/:id/expected-amount', getExpectedAmount);
router.get('/:id/pending-before-close', getPendingBeforeClose);
router.post('/:id/close', validateDto(CloseCashRegisterSessionDto), close);
router.post('/:id/force-close', validateDto(ForceCloseSessionDto), forceClose);
router.get('/:id/movements-detail', getMovementsDetail);
router.get('/:id/sales-by-payment-method', getSalesByPaymentMethod);

export default router;
