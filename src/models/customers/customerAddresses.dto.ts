import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * CUSTOMER ADDRESSES [RMS 11.2]. Maps the 4 `customers.*_customer_address*`
 * functions from `database/functions/04_customers.sql` (lines 228-299) —
 * customers-module, phase 5/9 of the rms_api plan, PR B (last PR, closes
 * the module). Mounted nested under `/customers/:idCustomer/addresses` —
 * same nesting criterion as PR-05's `productImages` / PR-11/12's
 * `supplierContacts`+`supplierBankAccounts` (every read/write scoped by
 * `p_id_customer`), confirmed from PR A's `fn_get_customer_by_id_full`
 * already surfacing `addresses` as a nested read-only array populated by
 * this PR's write paths.
 */

/**
 * Maps `customers.ps_create_customer_address(p_id_customer, p_alias,
 * p_address, p_reference DEFAULT NULL, p_zone DEFAULT NULL, p_is_default
 * DEFAULT false)`. `p_id_customer` comes from the route param
 * (`:idCustomer`), not the body. `alias` and `address` are SQL-required
 * (`p_address` via RAISE EXCEPTION on empty/NULL; `p_alias` has no SQL-side
 * NOT NULL check but is TRIM()'d at insert time) — mirrored here with
 * required decorators for a faster 400 on `address`, matching the SQL
 * validation; `alias` is required too since every address needs a
 * human-readable label (e.g. "Casa", "Oficina") for the FE dropdown.
 */
export class CreateCustomerAddressDto {
  @IsString()
  alias!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  zone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

/**
 * Maps `customers.ps_update_customer_address(p_id_customer_address,
 * p_alias DEFAULT NULL, p_address DEFAULT NULL, p_reference DEFAULT NULL,
 * p_zone DEFAULT NULL, p_is_default DEFAULT NULL)`. All fields optional
 * (partial update, SQL-side COALESCE/NULLIF keeps existing values).
 */
export class UpdateCustomerAddressDto {
  @IsOptional()
  @IsString()
  alias?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  zone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
