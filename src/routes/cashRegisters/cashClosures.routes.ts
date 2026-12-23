import { Router } from 'express';
import { create, voidClosure } from '@/controllers/cashRegisters/cashClosures.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { CreateCashClosureDto, VoidCashClosureDto } from '@/models/cashRegisters/cashClosures.dto';

/**
 * CASH CLOSURES (arqueo), mounted at `/cash-registers/closures`. Groups
 * the 2 `cash_registers.*` closure functions from `06_cash_registers.sql`
 * (lines 348-389, `-- CASH CLOSURE (arqueo) [22.5]`) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 3/3.
 */
const router = Router();

router.post('/', validateDto(CreateCashClosureDto), create);
router.post('/:id/void', validateDto(VoidCashClosureDto), voidClosure);

export default router;
