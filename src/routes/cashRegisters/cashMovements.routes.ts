import { Router } from 'express';
import { annul, create, list } from '@/controllers/cashRegisters/cashMovements.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  AnnulCashMovementDto,
  CreateCashMovementDto,
  GetCashMovementsFiltersDto,
} from '@/models/cashRegisters/cashMovements.dto';

/**
 * CASH MOVEMENTS / GASTOS, mounted at `/cash-registers/movements`. Groups
 * the 3 `cash_registers.*` movement functions from `06_cash_registers.sql`
 * (lines 442-519, `-- CASH MOVEMENTS / GASTOS [RMS 21.1-21.3]`) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 3/3.
 */
const router = Router();

router.get('/', validateQueryDto(GetCashMovementsFiltersDto), list);
router.post('/', validateDto(CreateCashMovementDto), create);
router.post('/:id/annul', validateDto(AnnulCashMovementDto), annul);

export default router;
