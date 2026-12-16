import { Router } from 'express';
import { getMenuCatalog } from '@/controllers/security/users.controller';

const router = Router();

// security.fn_get_menu_catalog() — zero params, no DTO (design #568).
// fn_get_permissions_catalog is delivered in PR-3 (roles module) but
// mounted at GET /api/v1/security/roles/permissions-catalog — see
// src/routes/security/roles.routes.ts — not here, to keep it alongside
// the other role-management endpoints it is most used with.
router.get('/menu', getMenuCatalog);

export default router;
