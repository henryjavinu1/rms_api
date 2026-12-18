import { Router } from 'express';
import {
  cancelReservation,
  create,
  listFloor,
  markClean,
  remove,
  reserve,
  setService,
  update,
} from '@/controllers/operation/tables.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateTableDto,
  GetTablesFloorFiltersDto,
  ReserveTableDto,
  SetTableServiceDto,
  UpdateTableDto,
} from '@/models/operation/tables.dto';

/**
 * TABLES [RMS Módulo 9, sección 12], mounted at `/operation/tables`.
 * Groups the 8 `operation.*` functions from `05_operation.sql` (lines
 * 68-194) — operation-module, phase 6/9 of the rms_api plan, PR 1/5
 * (areas + tables).
 *
 * The reservation/cleaning/service-toggle actions are all mounted under
 * `/:id/<action>`, so none of them collide with the root `GET /` filters
 * route or each other — no literal-vs-param ordering concern here since
 * every action route has a distinct second segment.
 */
const router = Router();

router.get('/', validateQueryDto(GetTablesFloorFiltersDto), listFloor);
router.post('/', validateDto(CreateTableDto), create);
router.patch('/:id', validateDto(UpdateTableDto), update);
router.delete('/:id', remove);
router.post('/:id/reserve', validateDto(ReserveTableDto), reserve);
router.post('/:id/cancel-reservation', cancelReservation);
router.post('/:id/mark-clean', markClean);
router.patch('/:id/service', validateDto(SetTableServiceDto), setService);

export default router;
