import { Router } from 'express';
import {
  create,
  createConversion,
  getById,
  getConversions,
  getFilters,
  remove,
  removeConversion,
  update,
} from '@/controllers/inventory/units.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateUnitConversionDto,
  CreateUnitDto,
  GetUnitConversionsFiltersDto,
  GetUnitsFiltersDto,
  UpdateUnitDto,
} from '@/models/inventory/units.dto';

const router = Router();

// Conversion routes are registered before `/:id` so the literal
// `/conversions` segment is never swallowed by the `:id` param route.
router.get('/conversions', validateQueryDto(GetUnitConversionsFiltersDto), getConversions);
router.post('/conversions', validateDto(CreateUnitConversionDto), createConversion);
router.delete('/conversions/:id', removeConversion);

router.get('/', validateQueryDto(GetUnitsFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateUnitDto), create);
router.patch('/:id', validateDto(UpdateUnitDto), update);
router.delete('/:id', remove);

export default router;
