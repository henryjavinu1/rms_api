import { Router } from 'express';
import { create, getFilters, remove, update } from '@/controllers/inventory/warehouses.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateWarehouseDto,
  GetWarehousesFiltersDto,
  UpdateWarehouseDto,
} from '@/models/inventory/warehouses.dto';

/**
 * WAREHOUSES [RMS Módulo 7], mounted at `/inventory/warehouses`. Filtered
 * by `idBranch` as an optional query param (`fn_get_warehouses_filters`'s
 * `p_id_branch DEFAULT NULL`) rather than nested under `/branch/:id` — the
 * function itself treats branch as one optional filter among several
 * (`name`, `isActive`), not a required scoping param, so a flat route with
 * query filters mirrors the function's actual shape (same "route mirrors
 * params" judgment used throughout PR-01..07).
 */
const router = Router();

router.get('/', validateQueryDto(GetWarehousesFiltersDto), getFilters);
router.post('/', validateDto(CreateWarehouseDto), create);
router.patch('/:id', validateDto(UpdateWarehouseDto), update);
router.delete('/:id', remove);

export default router;
