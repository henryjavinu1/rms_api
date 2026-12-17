import { Router } from 'express';
import { getFilters } from '@/controllers/security/auditLog.controller';
import { validateQueryDto } from '@/middlewares/validationsDto.middleware';
import { GetAuditLogFiltersDto } from '@/models/security/auditLog.dto';

const router = Router();

router.get('/', validateQueryDto(GetAuditLogFiltersDto), getFilters);

export default router;
