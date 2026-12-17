import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  update,
} from '@/controllers/security/fiscalAuthorizations.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateFiscalAuthorizationDto,
  GetFiscalAuthorizationsFiltersDto,
  UpdateFiscalAuthorizationDto,
} from '@/models/security/fiscalAuthorizations.dto';

const router = Router();

router.get('/', validateQueryDto(GetFiscalAuthorizationsFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateFiscalAuthorizationDto), create);
router.patch('/:id', validateDto(UpdateFiscalAuthorizationDto), update);
router.delete('/:id', remove);

export default router;
