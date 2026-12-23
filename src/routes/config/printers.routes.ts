import { Router } from 'express';
import { create, getById, getFilters, remove, update } from '@/controllers/config/printers.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreatePrinterDto, GetPrintersFiltersDto, UpdatePrinterDto } from '@/models/config/printers.dto';

const router = Router();

router.get('/', validateQueryDto(GetPrintersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreatePrinterDto), create);
router.patch('/:id', validateDto(UpdatePrinterDto), update);
router.delete('/:id', remove);

export default router;
