import { query } from '@/helpers/db.helper';
import {
  CreateSupplierBankAccountDto,
  UpdateSupplierBankAccountDto,
} from '@/models/inventory/supplierBankAccounts.dto';

/** Row shape returned by `inventory.fn_get_supplier_bank_accounts` (RETURNS TABLE). */
export interface FnGetSupplierBankAccountsRow {
  id_account: string;
  bank_name: string;
  account_number: string;
  account_type: string | null;
  currency: string | null;
  is_primary: boolean;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_supplier_bank_accounts` RETURNS TABLE — read via `rows` directly. */
export async function getSupplierBankAccounts(
  idSupplier: string,
): Promise<FnGetSupplierBankAccountsRow[]> {
  return query<FnGetSupplierBankAccountsRow>(
    'SELECT * FROM inventory.fn_get_supplier_bank_accounts($1)',
    [idSupplier],
  );
}

/** `ps_create_supplier_bank_account` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createSupplierBankAccount(
  idSupplier: string,
  dto: CreateSupplierBankAccountDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
    [
      idSupplier,
      dto.bankName,
      dto.accountNumber,
      dto.accountType ?? null,
      dto.currency ?? null,
      dto.isPrimary ?? false,
    ],
  );
  return rows[0].result;
}

/** `ps_update_supplier_bank_account` RETURNS scalar text — read via `rows[0].result`. */
export async function updateSupplierBankAccount(
  idAccount: string,
  dto: UpdateSupplierBankAccountDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
    [
      idAccount,
      dto.bankName ?? null,
      dto.accountNumber ?? null,
      dto.accountType ?? null,
      dto.currency ?? null,
      dto.isPrimary ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_supplier_bank_account` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteSupplierBankAccount(idAccount: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_supplier_bank_account($1) AS result',
    [idAccount],
  );
  return rows[0].result;
}
