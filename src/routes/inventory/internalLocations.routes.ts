import { Router } from 'express';
import {
  create,
  getFilters,
  remove,
  update,
} from '@/controllers/inventory/internalLocations.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateInternalLocationDto,
  GetInternalLocationsFiltersDto,
  UpdateInternalLocationDto,
} from '@/models/inventory/internalLocations.dto';

/**
 * INTERNAL LOCATIONS [RMS Módulo 7], mounted at
 * `/inventory/internal-locations`. Filtered by `idWarehouse` as an
 * optional query param (`fn_get_internal_locations`'s `p_id_warehouse
 * DEFAULT NULL`), not nested under `/warehouses/:idWarehouse/locations`
 * — the function itself treats the warehouse as one optional filter
 * among two (`isActive` is the other), not a required scoping param, so
 * a flat route with a query filter mirrors the function's actual shape
 * (same "route mirrors params" judgment used throughout PR-01..07).
 */
const router = Router();

router.get('/', validateQueryDto(GetInternalLocationsFiltersDto), getFilters);
router.post('/', validateDto(CreateInternalLocationDto), create);
router.patch('/:id', validateDto(UpdateInternalLocationDto), update);
router.delete('/:id', remove);

export default router;
