import { Router } from 'express';
import { create, getById, getFilters, remove, update } from '@/controllers/config/stations.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreateStationDto, GetStationsFiltersDto, UpdateStationDto } from '@/models/config/stations.dto';

const router = Router();

router.get('/', validateQueryDto(GetStationsFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateStationDto), create);
router.patch('/:id', validateDto(UpdateStationDto), update);
router.delete('/:id', remove);

export default router;
