import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  setState,
  toggleStatus,
  update,
} from '@/controllers/security/users.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateUserDto,
  GetUsersFiltersDto,
  SetUserStateDto,
  ToggleUserStatusDto,
  UpdateUserDto,
} from '@/models/security/users.dto';

const router = Router();

router.get('/', validateQueryDto(GetUsersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateUserDto), create);
router.patch('/:id', validateDto(UpdateUserDto), update);
router.patch('/:id/status', validateDto(ToggleUserStatusDto), toggleStatus);
router.patch('/:id/state', validateDto(SetUserStateDto), setState);
router.delete('/:id', remove);

export default router;
