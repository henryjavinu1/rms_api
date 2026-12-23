import { Router } from 'express';
import { assignUser, create, list, remove, update } from '@/controllers/cashRegisters/cashRegisters.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  AssignCashRegisterUserDto,
  CreateCashRegisterDto,
  GetCashRegistersFiltersDto,
  UpdateCashRegisterDto,
} from '@/models/cashRegisters/cashRegisters.dto';

/**
 * CASH REGISTER, mounted at `/cash-registers`. Groups 5 of the 9
 * `cash_registers.*` functions from `06_cash_registers.sql` (lines
 * 20-95) — cash-registers-module, phase 7/9 of the rms_api plan, PR 1/3
 * (cash register + turno).
 */
const router = Router();

router.get('/', validateQueryDto(GetCashRegistersFiltersDto), list);
router.post('/', validateDto(CreateCashRegisterDto), create);
router.patch('/:id', validateDto(UpdateCashRegisterDto), update);
router.delete('/:id', remove);
router.post('/:id/assign-user', validateDto(AssignCashRegisterUserDto), assignUser);

export default router;
