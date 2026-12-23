import { Router } from 'express';
import {
  create,
  list,
  remove,
  update,
} from '@/controllers/cashRegisters/expenseCategories.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateExpenseCategoryDto,
  GetExpenseCategoriesFiltersDto,
  UpdateExpenseCategoryDto,
} from '@/models/cashRegisters/expenseCategories.dto';

/**
 * EXPENSE CATEGORIES, mounted at `/cash-registers/expense-categories`.
 * Groups the 4 `cash_registers.*` expense category functions from
 * `06_cash_registers.sql` (lines 391-440, `-- EXPENSE CATEGORIES [RMS
 * Módulo 18, sección 21.2]`) — cash-registers-module, phase 7/9 of the
 * rms_api plan, PR 3/3.
 */
const router = Router();

router.get('/', validateQueryDto(GetExpenseCategoriesFiltersDto), list);
router.post('/', validateDto(CreateExpenseCategoryDto), create);
router.put('/:id', validateDto(UpdateExpenseCategoryDto), update);
router.delete('/:id', remove);

export default router;
