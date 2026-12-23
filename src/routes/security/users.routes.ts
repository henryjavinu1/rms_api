import { Router } from 'express';
import {
  changeOwnPassword,
  create,
  getById,
  getFilters,
  getMenuAccess,
  getMenuAccessSelf,
  remove,
  resetPassword,
  saveMenuAccess,
  setPin,
  setState,
  toggleStatus,
  update,
} from '@/controllers/security/users.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  ChangeOwnPasswordDto,
  ResetUserPasswordDto,
  SaveUserMenuAccessDto,
  SetUserPinDto,
} from '@/models/security/userSelfService.dto';
import {
  CreateUserDto,
  GetUsersFiltersDto,
  SetUserStateDto,
  ToggleUserStatusDto,
  UpdateUserDto,
} from '@/models/security/users.dto';

const router = Router();

// `/me/*` routes MUST be registered BEFORE `/:id` routes — otherwise
// Express matches the literal segment "me" as the `:id` param and these
// self-service endpoints never get reached (known risk, documented in
// design #568 and tasks #576).
//
// Verbs: POST for all 4 mutating self-service/menu-access endpoints per
// explicit PR-2b apply instruction — deviation from design #568's
// one-line PR-2 inventory (which listed PATCH/PATCH/PATCH/PUT). Noted in
// apply-progress-pr2b.
router.post('/me/password', validateDto(ChangeOwnPasswordDto), changeOwnPassword);
router.get('/me/menu-access', getMenuAccessSelf);

router.get('/', validateQueryDto(GetUsersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateUserDto), create);
router.patch('/:id', validateDto(UpdateUserDto), update);
router.patch('/:id/status', validateDto(ToggleUserStatusDto), toggleStatus);
router.patch('/:id/state', validateDto(SetUserStateDto), setState);
router.delete('/:id', remove);

router.post('/:id/password/reset', validateDto(ResetUserPasswordDto), resetPassword);
router.post('/:id/pin', validateDto(SetUserPinDto), setPin);
router.post('/:id/menu-access', validateDto(SaveUserMenuAccessDto), saveMenuAccess);
router.get('/:id/menu-access', getMenuAccess);

export default router;
