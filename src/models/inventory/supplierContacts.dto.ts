import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * SUPPLIER CONTACTS. Maps the 4 `inventory.*_supplier_contact*` functions
 * from `database/functions/03_inventory.sql` (lines 1561-1599) —
 * inventory-module, phase 4/9 of the rms_api plan, twelfth PR
 * (12-suppliers-contacts-banking). Mounted nested under
 * `/inventory/suppliers/:idSupplier/contacts` — same nesting criterion
 * applied to PR-05's `productImages` (list/create both scope by
 * `p_id_supplier`), confirmed from PR-11's `fn_get_supplier_by_id_full`
 * already surfacing `contacts` as a nested read-only array populated by
 * this PR's write paths.
 */

/**
 * Maps `inventory.ps_create_supplier_contact(p_id_supplier, p_name,
 * p_phone DEFAULT NULL, p_email DEFAULT NULL, p_role DEFAULT NULL)`.
 * `p_id_supplier` comes from the route param (`:idSupplier`), not the body.
 * `name` is SQL-required (RAISE EXCEPTION via NOT NULL/TRIM at insert time);
 * mirrored here with a required decorator for a faster 400.
 */
export class CreateSupplierContactDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  role?: string;
}

/**
 * Maps `inventory.ps_update_supplier_contact(p_id_contact, p_name DEFAULT
 * NULL, p_phone DEFAULT NULL, p_email DEFAULT NULL, p_role DEFAULT NULL,
 * p_is_active DEFAULT NULL)`. All fields optional (partial update, SQL-side
 * COALESCE/NULLIF keeps existing values).
 */
export class UpdateSupplierContactDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
