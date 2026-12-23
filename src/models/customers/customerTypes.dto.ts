import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * CUSTOMER_TYPE. Maps the 4 `customers.*` functions from
 * `database/functions/04_customers.sql` (lines 12-57) — customers-module,
 * phase 5/9 of the rms_api plan, PR A (types + core).
 *
 * `fn_get_customer_types(p_is_active DEFAULT NULL)` is a query-param
 * filter list; routed via `GetCustomerTypesFiltersDto`.
 */
export class GetCustomerTypesFiltersDto {
  @IsOptional()
  @IsString()
  isActive?: string;
}

/** Maps `customers.ps_create_customer_type(p_type_customer, p_observations DEFAULT NULL)`. */
export class CreateCustomerTypeDto {
  @IsString()
  typeCustomer!: string;

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `customers.ps_update_customer_type(p_id, p_type_customer DEFAULT
 * NULL, p_observations DEFAULT NULL, p_is_active DEFAULT NULL)`. `p_id`
 * travels via the route param, not here.
 */
export class UpdateCustomerTypeDto {
  @IsOptional()
  @IsString()
  typeCustomer?: string;

  @IsOptional()
  @IsString()
  observations?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
