import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * SUPPLIER BANK ACCOUNTS. Maps the 4 `inventory.*_supplier_bank_account*`
 * functions from `database/functions/03_inventory.sql` (lines 1601-1644) —
 * inventory-module, phase 4/9 of the rms_api plan, twelfth PR
 * (12-suppliers-contacts-banking). Mounted nested under
 * `/inventory/suppliers/:idSupplier/bank-accounts` — same nesting criterion
 * as `supplierContacts` (list/create both scope by `p_id_supplier`).
 */

/**
 * Maps `inventory.ps_create_supplier_bank_account(p_id_supplier,
 * p_bank_name, p_account_number, p_account_type DEFAULT NULL, p_currency
 * DEFAULT NULL, p_is_primary DEFAULT false)`. `p_id_supplier` comes from the
 * route param (`:idSupplier`), not the body. `bankName`/`accountNumber` are
 * SQL-required (RAISE EXCEPTION via NOT NULL/TRIM at insert time); mirrored
 * here with required decorators for a faster 400.
 */
export class CreateSupplierBankAccountDto {
  @IsString()
  bankName!: string;

  @IsString()
  accountNumber!: string;

  @IsOptional()
  @IsString()
  accountType?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

/**
 * Maps `inventory.ps_update_supplier_bank_account(p_id_account, p_bank_name
 * DEFAULT NULL, p_account_number DEFAULT NULL, p_account_type DEFAULT NULL,
 * p_currency DEFAULT NULL, p_is_primary DEFAULT NULL)`. All fields optional
 * (partial update, SQL-side COALESCE/NULLIF keeps existing values).
 */
export class UpdateSupplierBankAccountDto {
  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  accountNumber?: string;

  @IsOptional()
  @IsString()
  accountType?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
