import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  toggleStatus,
  update,
} from '@/controllers/inventory/suppliers.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateSupplierDto,
  GetSuppliersFiltersDto,
  ToggleSupplierStatusDto,
  UpdateSupplierDto,
} from '@/models/inventory/suppliers.dto';

const router = Router();

router.get('/', validateQueryDto(GetSuppliersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateSupplierDto), create);
router.patch('/:id', validateDto(UpdateSupplierDto), update);
router.patch('/:id/status', validateDto(ToggleSupplierStatusDto), toggleStatus);
router.delete('/:id', remove);

export default router;
