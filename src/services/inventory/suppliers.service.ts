import { query } from '@/helpers/db.helper';
import {
  CreateSupplierDto,
  GetSuppliersFiltersDto,
  UpdateSupplierDto,
} from '@/models/inventory/suppliers.dto';

/** Contact row nested inside `fn_get_supplier_by_id_full`'s json — populated once PR-12 ships the write paths. */
export interface SupplierFullContact {
  id_contact: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string | null;
}

/** Bank account row nested inside `fn_get_supplier_by_id_full`'s json — populated once PR-12 ships the write paths. */
export interface SupplierFullBankAccount {
  id_account: string;
  bank_name: string;
  account_number: string;
  is_primary: boolean;
}

/** Shape returned by `inventory.fn_get_supplier_by_id_full` (RETURNS json). */
export interface SupplierFull {
  id_supplier: string;
  name: string;
  business_name: string;
  tax_identifier: string;
  entity_type: string | null;
  supplier_type: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  contact: string | null;
  country: string | null;
  is_active: boolean;
  contacts: SupplierFullContact[];
  bank_accounts: SupplierFullBankAccount[];
}

/** Row shape returned by `inventory.fn_get_suppliers_filters` (RETURNS TABLE). */
export interface FnGetSuppliersFiltersRow {
  id_supplier: string;
  name: string;
  business_name: string;
  tax_identifier: string;
  phone: string | null;
  is_active: boolean;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_get_supplier_by_id_full` RETURNS json — read via `rows[0].result`. */
export async function getSupplierByIdFull(idSupplier: string): Promise<SupplierFull> {
  const rows = await query<QueryRow<SupplierFull>>(
    'SELECT inventory.fn_get_supplier_by_id_full($1) AS result',
    [idSupplier],
  );
  return rows[0].result;
}

export async function getSuppliersFilters(
  dto: GetSuppliersFiltersDto,
): Promise<FnGetSuppliersFiltersRow[]> {
  return query<FnGetSuppliersFiltersRow>(
    'SELECT * FROM inventory.fn_get_suppliers_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.name ?? null,
      dto.taxIdentifier ?? null,
      dto.supplierType ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_supplier` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createSupplier(dto: CreateSupplierDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_supplier($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS result',
    [
      dto.name,
      dto.businessName,
      dto.taxIdentifier,
      dto.entityType ?? null,
      dto.supplierType ?? null,
      dto.phone ?? null,
      dto.email ?? null,
      dto.address ?? null,
      dto.contact ?? null,
      dto.country ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_supplier` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateSupplier(
  idSupplier: string,
  dto: UpdateSupplierDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_supplier($1, $2, $3, $4, $5, $6, $7, $8) AS result',
    [
      idSupplier,
      dto.name ?? null,
      dto.businessName ?? null,
      dto.phone ?? null,
      dto.email ?? null,
      dto.address ?? null,
      dto.contact ?? null,
      dto.country ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_toggle_supplier_status` RETURNS scalar uuid — read via `rows[0].result`. */
export async function toggleSupplierStatus(
  idSupplier: string,
  isActive: boolean,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_toggle_supplier_status($1, $2) AS result',
    [idSupplier, isActive],
  );
  return rows[0].result;
}

/** `ps_delete_supplier` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteSupplier(idSupplier: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_supplier($1) AS result',
    [idSupplier],
  );
  return rows[0].result;
}
