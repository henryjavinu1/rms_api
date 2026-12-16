import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  getPermissionsCatalog,
  remove,
  update,
} from '@/controllers/security/roles.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreateRoleDto, GetPermissionsCatalogDto, GetRolesFiltersDto, UpdateRoleDto } from '@/models/security/roles.dto';

const router = Router();

// `/permissions-catalog` MUST be registered BEFORE `/:id` — otherwise
// Express matches the literal segment "permissions-catalog" as the `:id`
// param. Same ordering risk already documented for `/me/*` in PR-2b.
router.get(
  '/permissions-catalog',
  validateQueryDto(GetPermissionsCatalogDto),
  getPermissionsCatalog,
);

router.get('/', validateQueryDto(GetRolesFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateRoleDto), create);
router.patch('/:id', validateDto(UpdateRoleDto), update);
router.delete('/:id', remove);

export default router;
