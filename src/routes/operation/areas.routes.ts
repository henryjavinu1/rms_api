import { Router } from 'express';
import { create, list, remove, update } from '@/controllers/operation/areas.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { CreateAreaDto, GetAreasFiltersDto, UpdateAreaDto } from '@/models/operation/areas.dto';

/**
 * AREAS, mounted at `/operation/areas`. Groups the 4 `operation.*`
 * functions from `05_operation.sql` (lines 16-61) — operation-module,
 * phase 6/9 of the rms_api plan, PR 1/5 (areas + tables).
 */
const router = Router();

router.get('/', validateQueryDto(GetAreasFiltersDto), list);
router.post('/', validateDto(CreateAreaDto), create);
router.patch('/:id', validateDto(UpdateAreaDto), update);
router.delete('/:id', remove);

export default router;
