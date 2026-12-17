import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  toggleStatus,
  update,
} from '@/controllers/inventory/suppliers.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateSupplierDto,
  GetSuppliersFiltersDto,
  ToggleSupplierStatusDto,
  UpdateSupplierDto,
} from '@/models/inventory/suppliers.dto';
import supplierBankAccountsRoutes from '@/routes/inventory/supplierBankAccounts.routes';
import supplierContactsRoutes from '@/routes/inventory/supplierContacts.routes';

const router = Router();

router.get('/', validateQueryDto(GetSuppliersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateSupplierDto), create);
router.patch('/:id', validateDto(UpdateSupplierDto), update);
router.patch('/:id/status', validateDto(ToggleSupplierStatusDto), toggleStatus);
router.delete('/:id', remove);

/**
 * Both `supplier_contacts` and `supplier_bank_accounts` CRUD scope every
 * read/write by `p_id_supplier` (confirmed from `fn_get_supplier_contacts`/
 * `fn_get_supplier_bank_accounts` and the `ps_create_*` functions in
 * `03_inventory.sql` lines 1561-1644), so both are mounted nested here —
 * same ownership-nesting criterion as PR-05's
 * `/products/:idProduct/images` (products.routes.ts).
 */
router.use('/:idSupplier/contacts', supplierContactsRoutes);
router.use('/:idSupplier/bank-accounts', supplierBankAccountsRoutes);

export default router;
