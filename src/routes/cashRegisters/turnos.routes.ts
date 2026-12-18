import { Router } from 'express';
import { assignEmployee, create, list, remove } from '@/controllers/cashRegisters/turnos.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { AssignEmployeeTurnoDto, CreateTurnoDto, GetTurnosFiltersDto } from '@/models/cashRegisters/turnos.dto';

/**
 * TURNO, mounted at `/cash-registers/turnos`. Groups 4 of the 9
 * `cash_registers.*` functions from `06_cash_registers.sql` (lines
 * 97-153) — cash-registers-module, phase 7/9 of the rms_api plan, PR 1/3
 * (cash register + turno).
 */
const router = Router();

router.get('/', validateQueryDto(GetTurnosFiltersDto), list);
router.post('/', validateDto(CreateTurnoDto), create);
router.delete('/:id', remove);
router.post('/:id/assign-employee', validateDto(AssignEmployeeTurnoDto), assignEmployee);

export default router;
