import { Router } from 'express';
import { create, getById, getFilters, remove, update } from '@/controllers/security/taxRates.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreateTaxRateDto, GetTaxRatesFiltersDto, UpdateTaxRateDto } from '@/models/security/taxRates.dto';

const router = Router();

router.get('/', validateQueryDto(GetTaxRatesFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateTaxRateDto), create);
router.patch('/:id', validateDto(UpdateTaxRateDto), update);
router.delete('/:id', remove);

export default router;
