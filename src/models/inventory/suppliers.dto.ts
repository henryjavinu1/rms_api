import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * SUPPLIERS core. Maps the 6 `inventory.*` supplier functions from
 * `database/functions/03_inventory.sql` (lines 1459-1559) — inventory-module,
 * phase 4/9 of the rms_api plan, eleventh PR (11-suppliers-core). Same
 * conventions consolidated during security-module (design #568, summary
 * #587) and reconfirmed in every inventory PR since PR-01 (summary #592):
 * string-shaped query DTOs (no `@Type()`, no `reflect-metadata` in this
 * repo), coercion done in the service layer.
 *
 * Contacts (`supplier_contacts`) and bank accounts (`supplier_bank_accounts`)
 * CRUD belong to PR-12 (suppliers-contacts-banking) — out of scope here.
 * `fn_get_supplier_by_id_full` does surface `contacts`/`bank_accounts` as
 * read-only nested arrays (populated once PR-12 ships the write paths), but
 * no DTO for mutating those sub-resources is added in this PR.
 */

/**
 * Query-param filters for `inventory.fn_get_suppliers_filters(p_name
 * DEFAULT NULL, p_tax_identifier DEFAULT NULL, p_supplier_type DEFAULT NULL,
 * p_is_active DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetSuppliersFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  taxIdentifier?: string;

  @IsOptional()
  @IsString()
  supplierType?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `inventory.ps_create_supplier(p_name, p_business_name,
 * p_tax_identifier, p_entity_type DEFAULT NULL, p_supplier_type DEFAULT NULL,
 * p_phone DEFAULT NULL, p_email DEFAULT NULL, p_address DEFAULT NULL,
 * p_contact DEFAULT NULL, p_country DEFAULT NULL)`. `name`, `businessName`
 * and `taxIdentifier` are SQL-required (RAISE EXCEPTION if blank); mirrored
 * here with required decorators for a faster 400 without a round-trip to
 * Postgres. `entityType`/`supplierType` are SQL-validated against a fixed
 * set of values (`NATURAL`/`JURIDICA`, `LOCAL`/`INTERNACIONAL`) — left to
 * Postgres, no client-side `@IsIn` duplicating that check (same judgment as
 * other enum-ish free-text params across this module, e.g.
 * `CreateCategoryDto`/`CreateProductDto`).
 */
export class CreateSupplierDto {
  @IsString()
  name!: string;

  @IsString()
  businessName!: string;

  @IsString()
  taxIdentifier!: string;

  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @IsString()
  supplierType?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  contact?: string;

  @IsOptional()
  @IsString()
  country?: string;
}

/**
 * Maps `inventory.ps_update_supplier(p_id_supplier, p_name DEFAULT NULL,
 * p_business_name DEFAULT NULL, p_phone DEFAULT NULL, p_email DEFAULT NULL,
 * p_address DEFAULT NULL, p_contact DEFAULT NULL, p_country DEFAULT NULL)`.
 * All fields optional (partial update, SQL-side COALESCE/NULLIF keeps
 * existing values). Note `tax_identifier`/`entity_type`/`supplier_type` are
 * NOT updatable through this function — confirmed from the exact SQL
 * signature, not assumed.
 */
export class UpdateSupplierDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  businessName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  contact?: string;

  @IsOptional()
  @IsString()
  country?: string;
}

/** Maps `inventory.ps_toggle_supplier_status(p_id_supplier, p_is_active)`. */
export class ToggleSupplierStatusDto {
  @IsBoolean()
  isActive!: boolean;
}
