import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  getPositions,
  getWithoutUser,
  remove,
  toggleStatus,
  update,
} from '@/controllers/security/employees.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateEmployeeDto,
  GetEmployeesFiltersDto,
  ToggleEmployeeStatusDto,
  UpdateEmployeeDto,
} from '@/models/security/employees.dto';

const router = Router();

// `/positions` and `/without-user` MUST be registered BEFORE `/:id` —
// otherwise Express matches the literal segment as the `:id` param. Same
// ordering risk already documented for `/me/*` (PR-2b) and
// `/permissions-catalog` (PR-3). `fn_get_positions` is mounted here
// (not in catalogs.routes.ts) because it is a position selector consumed
// primarily by the employee create/update forms of this same module —
// same criterion already used for `fn_get_permissions_catalog` living
// inside roles.routes.ts rather than catalogs.routes.ts.
router.get('/positions', getPositions);
router.get('/without-user', getWithoutUser);

router.get('/', validateQueryDto(GetEmployeesFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateEmployeeDto), create);
router.patch('/:id', validateDto(UpdateEmployeeDto), update);
router.patch('/:id/status', validateDto(ToggleEmployeeStatusDto), toggleStatus);
router.delete('/:id', remove);

export default router;
