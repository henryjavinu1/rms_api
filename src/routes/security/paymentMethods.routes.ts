import { Router } from 'express';
import { create, getAll, getById, remove, update } from '@/controllers/security/paymentMethods.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreatePaymentMethodDto,
  GetPaymentMethodsFiltersDto,
  UpdatePaymentMethodDto,
} from '@/models/security/paymentMethods.dto';

const router = Router();

router.get('/', validateQueryDto(GetPaymentMethodsFiltersDto), getAll);
router.get('/:id', getById);
router.post('/', validateDto(CreatePaymentMethodDto), create);
router.patch('/:id', validateDto(UpdatePaymentMethodDto), update);
router.delete('/:id', remove);

export default router;
