import { Router } from 'express';
import {
  create,
  getFilters,
  getLeaves,
  getTree,
  remove,
  update,
} from '@/controllers/inventory/categories.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateCategoryDto,
  GetCategoriesFiltersDto,
  GetCategoryTreeFiltersDto,
  UpdateCategoryDto,
} from '@/models/inventory/categories.dto';

const router = Router();

// `/tree` and `/leaves` are registered before `/:id` so those literal
// segments are never swallowed by the `:id` param route (Express matches
// route order, not specificity) — same pattern as units/conversions.
router.get('/tree', validateQueryDto(GetCategoryTreeFiltersDto), getTree);
router.get('/leaves', getLeaves);

router.get('/', validateQueryDto(GetCategoriesFiltersDto), getFilters);
router.post('/', validateDto(CreateCategoryDto), create);
router.patch('/:id', validateDto(UpdateCategoryDto), update);
router.delete('/:id', remove);

export default router;
