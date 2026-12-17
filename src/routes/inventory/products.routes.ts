import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  setAvailability,
  toggleStatus,
  update,
} from '@/controllers/inventory/products.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateProductDto,
  GetProductsFiltersDto,
  SetProductAvailabilityDto,
  ToggleProductStatusDto,
  UpdateProductDto,
} from '@/models/inventory/products.dto';

const router = Router();

router.get('/', validateQueryDto(GetProductsFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateProductDto), create);
router.patch('/:id', validateDto(UpdateProductDto), update);
router.patch('/:id/status', validateDto(ToggleProductStatusDto), toggleStatus);
router.patch('/:id/availability', validateDto(SetProductAvailabilityDto), setAvailability);
router.delete('/:id', remove);

export default router;
