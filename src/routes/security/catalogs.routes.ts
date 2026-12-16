import { Router } from 'express';
import { getMenuCatalog } from '@/controllers/security/users.controller';

const router = Router();

// security.fn_get_menu_catalog() — zero params, no DTO (design #568).
// fn_get_permissions_catalog deferred to PR-3 (roles) per design inventory.
router.get('/menu', getMenuCatalog);

export default router;
