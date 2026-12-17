import { Router } from 'express';
import { create, getById, getFilters, remove, update } from '@/controllers/inventory/branch.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreateBranchDto, GetBranchesFiltersDto, UpdateBranchDto } from '@/models/inventory/branch.dto';

const router = Router();

router.get('/', validateQueryDto(GetBranchesFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateBranchDto), create);
router.patch('/:id', validateDto(UpdateBranchDto), update);
router.delete('/:id', remove);

export default router;
