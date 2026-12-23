import { Router } from 'express';
import {
  create,
  getFilters,
  remove,
  update,
} from '@/controllers/inventory/warehouseTypes.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateWarehouseTypeDto,
  GetWarehouseTypesFiltersDto,
  UpdateWarehouseTypeDto,
} from '@/models/inventory/warehouseTypes.dto';

/**
 * WAREHOUSE TYPES catalog [RMS Módulo 7], mounted at
 * `/inventory/warehouse-types`. Small reference catalog, same CRUD shape
 * already used for `units`/`categories` (PR-02/PR-03).
 */
const router = Router();

router.get('/', validateQueryDto(GetWarehouseTypesFiltersDto), getFilters);
router.post('/', validateDto(CreateWarehouseTypeDto), create);
router.patch('/:id', validateDto(UpdateWarehouseTypeDto), update);
router.delete('/:id', remove);

export default router;
